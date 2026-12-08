/**
 * Zustand store for the opt-in Live Supabase Transaction Guard panel (D14).
 * Invariants: keeps simulationStore.ts untouched, reuses pure
 * server/ledgerScript.ts (which runs src/engine/ tokenize() + validate()) so
 * client previews never drift from the server gate, and delegates HTTP calls
 * to LedgerApi.
 */
import { create } from 'zustand';
import {
  evaluateLedgerScript,
  extractControlSource,
} from '../../server/ledgerScript.ts';
import {
  DEFAULT_LEDGER_EXAMPLE,
  type LedgerExamplePreset,
} from '../data/ledgerExamples.ts';
import type { RejectionRuleId } from '../engine/index.ts';
import {
  ledgerApi,
  type LedgerAccount,
  type LedgerApi,
  type LedgerExecuteResult,
} from '../services/ledgerApi.ts';

export type LedgerHealthStatus =
  'IDLE' | 'CHECKING' | 'CONNECTED' | 'UNCONFIGURED' | 'ERROR';

export type LedgerOutcome = { readonly status: 'IDLE' } | LedgerExecuteResult;

export type ClientGuardPreview =
  | { readonly kind: 'EMPTY'; readonly label: string }
  | { readonly kind: 'INPUT_ERROR'; readonly label: string }
  | { readonly kind: 'APPLICATION_LIMIT'; readonly label: string }
  | {
      readonly kind: 'REJECTED';
      readonly rule: RejectionRuleId;
      readonly line: number;
      readonly label: string;
    }
  | { readonly kind: 'OPEN_SCOPES'; readonly label: string }
  | { readonly kind: 'CLOSED'; readonly label: string };

export function projectControlLines(source: string): string {
  return extractControlSource(source);
}

export function previewClientGuard(source: string): ClientGuardPreview {
  const evaluation = evaluateLedgerScript(source);
  if (evaluation.status === 'ALLOWED') {
    return { kind: 'CLOSED', label: 'ACCEPTED · CLOSED' };
  }

  switch (evaluation.reason) {
    case 'INPUT_ERROR': {
      const first = evaluation.diagnostics[0];
      if (first.code === 'EMPTY_SCRIPT') {
        return { kind: 'EMPTY', label: 'EMPTY SCRIPT' };
      }
      return {
        kind: 'INPUT_ERROR',
        label: `INPUT ERROR (line ${first.line})`,
      };
    }
    case 'APPLICATION_LIMIT':
      return {
        kind: 'APPLICATION_LIMIT',
        label: `APPLICATION LIMIT (> ${evaluation.limit.toLocaleString('en-US')})`,
      };
    case 'REJECTED':
      return {
        kind: 'REJECTED',
        rule: evaluation.validation.rejection.rule,
        line: evaluation.validation.rejection.line,
        label: `REJECTED (${evaluation.validation.rejection.rule} · line ${evaluation.validation.rejection.line})`,
      };
    case 'OPEN_SCOPES':
      return {
        kind: 'OPEN_SCOPES',
        label: 'ACCEPTED · OPEN SCOPES (will block)',
      };
    default: {
      const unreachable: never = evaluation;
      return unreachable;
    }
  }
}

export type LedgerStoreState = {
  readonly source: string;
  readonly selectedPresetId: LedgerExamplePreset['id'] | null;
  readonly healthStatus: LedgerHealthStatus;
  readonly healthMessage: string;
  readonly accounts: readonly LedgerAccount[];
  readonly isBusy: boolean;
  readonly lastOutcome: LedgerOutcome;
};

export type LedgerStoreActions = {
  readonly setSource: (nextSource: string) => void;
  readonly loadPreset: (preset: LedgerExamplePreset) => void;
  readonly refreshStatus: () => Promise<void>;
  readonly execute: () => Promise<void>;
  readonly resetAccounts: () => Promise<void>;
};

export type LedgerStore = LedgerStoreState & LedgerStoreActions;

const IDLE_OUTCOME: LedgerOutcome = Object.freeze({ status: 'IDLE' });

export function createLedgerStore(api: LedgerApi = ledgerApi) {
  let requestVersion = 0;
  let statusVersion = 0;

  return create<LedgerStore>((set, get) => ({
    source: DEFAULT_LEDGER_EXAMPLE.source,
    selectedPresetId: DEFAULT_LEDGER_EXAMPLE.id,
    healthStatus: 'IDLE',
    healthMessage: 'Not checked yet.',
    accounts: [],
    isBusy: false,
    lastOutcome: IDLE_OUTCOME,

    setSource: (nextSource: string) => {
      requestVersion += 1;
      set({
        source: nextSource,
        selectedPresetId: null,
        lastOutcome: IDLE_OUTCOME,
      });
    },

    loadPreset: (preset: LedgerExamplePreset) => {
      requestVersion += 1;
      set({
        source: preset.source,
        selectedPresetId: preset.id,
        lastOutcome: IDLE_OUTCOME,
      });
    },

    refreshStatus: async () => {
      statusVersion += 1;
      const version = statusVersion;
      set({ healthStatus: 'CHECKING', healthMessage: 'Checking API…' });
      try {
        const health = await api.getHealth();
        if (version !== statusVersion) {
          return;
        }
        if (!health.configured) {
          set({
            healthStatus: health.error ? 'ERROR' : 'UNCONFIGURED',
            healthMessage:
              health.error ?? 'DATABASE_URL is not configured in server .env.',
            accounts: [],
          });
          return;
        }

        if (!health.connected || !health.ok) {
          set({
            healthStatus: 'ERROR',
            healthMessage: health.error ?? 'Supabase database is unreachable.',
            accounts: [],
          });
          return;
        }

        const accountsResult = await api.getAccounts();
        if (version !== statusVersion) {
          return;
        }
        if (!accountsResult.ok) {
          set({
            healthStatus: 'ERROR',
            healthMessage: accountsResult.error,
            accounts: [],
          });
          return;
        }

        set({
          healthStatus: 'CONNECTED',
          healthMessage: 'Balances from Supabase.',
          accounts: accountsResult.accounts,
        });
      } catch (error) {
        if (version !== statusVersion) {
          return;
        }
        set({
          healthStatus: 'ERROR',
          healthMessage: error instanceof Error ? error.message : String(error),
          accounts: [],
        });
      }
    },

    execute: async () => {
      if (get().isBusy) {
        return;
      }
      requestVersion += 1;
      const versionAtStart = requestVersion;
      set({ isBusy: true });
      try {
        const result = await api.executeScript(get().source);
        const isCurrent = versionAtStart === requestVersion;
        switch (result.status) {
          case 'COMMITTED':
            statusVersion += 1;
            set({
              isBusy: false,
              lastOutcome: isCurrent ? result : get().lastOutcome,
              accounts:
                result.accounts.length > 0 ? result.accounts : get().accounts,
              healthStatus: 'CONNECTED',
              healthMessage: 'Balances from Supabase.',
            });
            return;
          case 'DB_RUNTIME_ERROR': {
            const hasBalances = result.accounts.length > 0;
            if (hasBalances) {
              // The new balances replace the pending refresh result.
              statusVersion += 1;
            }
            set({
              isBusy: false,
              lastOutcome: isCurrent ? result : get().lastOutcome,
              ...(hasBalances
                ? {
                    accounts: result.accounts,
                    healthStatus: 'CONNECTED',
                    healthMessage: 'Balances from Supabase.',
                  }
                : {}),
            });
            return;
          }
          case 'BLOCKED':
          case 'ERROR':
            set({
              isBusy: false,
              lastOutcome: isCurrent ? result : get().lastOutcome,
            });
            return;
          default: {
            const unreachable: never = result;
            return unreachable;
          }
        }
      } catch (error) {
        const isCurrent = versionAtStart === requestVersion;
        set({
          isBusy: false,
          lastOutcome: isCurrent
            ? {
                status: 'ERROR',
                httpStatus: 0,
                error: error instanceof Error ? error.message : String(error),
              }
            : get().lastOutcome,
        });
      }
    },

    resetAccounts: async () => {
      if (get().isBusy) {
        return;
      }
      set({ isBusy: true });
      try {
        const result = await api.resetAccounts();
        if (!result.ok) {
          set({
            isBusy: false,
            lastOutcome: {
              status: 'ERROR',
              httpStatus: result.status,
              error: result.error,
            },
          });
          return;
        }
        statusVersion += 1;
        set({
          isBusy: false,
          accounts: result.accounts,
          healthStatus: 'CONNECTED',
          healthMessage: 'Demo balances reset.',
          lastOutcome: IDLE_OUTCOME,
        });
      } catch (error) {
        set({
          isBusy: false,
          lastOutcome: {
            status: 'ERROR',
            httpStatus: 0,
            error: error instanceof Error ? error.message : String(error),
          },
        });
      }
    },
  }));
}

export const useLedgerStore = createLedgerStore();

/**
 * Zustand store for the opt-in Live Supabase Transaction Guard panel (D14).
 * Invariants: keeps simulationStore.ts untouched, projects control lines into
 * pure src/engine/ tokenize() + validate(), and delegates HTTP calls to LedgerApi.
 */
import { create } from 'zustand';
import {
  DEFAULT_LEDGER_EXAMPLE,
  type LedgerExamplePreset,
} from '../data/ledgerExamples.ts';
import {
  MAX_OPERATIONS_LIMIT,
  tokenize,
  validate,
  type RejectionRuleId,
} from '../engine/index.ts';
import {
  ledgerApi,
  type LedgerAccount,
  type LedgerApi,
  type LedgerExecuteResult,
} from '../services/ledgerApi.ts';

const HORIZONTAL_EDGE_SPACE = /^[ \t]+|[ \t]+$/g;
const TRANSFER_PATTERN =
  /^TRANSFER\([ \t]*([A-Za-z]+)[ \t]*,[ \t]*([A-Za-z]+)[ \t]*,[ \t]*([0-9]+)[ \t]*\)$/;
const ALLOWED_ACCOUNTS = new Set(['Alice', 'Bob', 'Carol']);
const MAX_TRANSFER_AMOUNT = 1_000_000;

function isValidTransferLine(trimmed: string): boolean {
  const match = TRANSFER_PATTERN.exec(trimmed);
  if (match === null) {
    return false;
  }
  const from = match[1] ?? '';
  const to = match[2] ?? '';
  const amount = Number.parseInt(match[3] ?? '', 10);
  return (
    ALLOWED_ACCOUNTS.has(from) &&
    ALLOWED_ACCOUNTS.has(to) &&
    from !== to &&
    Number.isSafeInteger(amount) &&
    amount >= 1 &&
    amount <= MAX_TRANSFER_AMOUNT
  );
}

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
  const lines = source.split(/\r?\n/);
  const controlLines: string[] = [];
  for (const rawLine of lines) {
    const trimmed = rawLine.replace(HORIZONTAL_EDGE_SPACE, '');
    if (trimmed.length === 0 || trimmed.startsWith('TRANSFER')) {
      continue;
    }
    controlLines.push(trimmed);
  }
  return controlLines.join('\n');
}

export function previewClientGuard(source: string): ClientGuardPreview {
  const rawLines = source.split(/\r?\n/);
  const alignedControlLines: string[] = [];
  const transferLines: number[] = [];
  let firstInvalidTransferLine: number | null = null;
  let nonBlankCount = 0;

  for (const [index, rawLine] of rawLines.entries()) {
    const trimmed = rawLine.replace(HORIZONTAL_EDGE_SPACE, '');
    const line = index + 1;
    if (trimmed.length === 0) {
      alignedControlLines.push('');
      continue;
    }
    nonBlankCount += 1;
    if (trimmed.startsWith('TRANSFER')) {
      if (isValidTransferLine(trimmed)) {
        transferLines.push(line);
      } else if (firstInvalidTransferLine === null) {
        firstInvalidTransferLine = line;
      }
      alignedControlLines.push('');
      continue;
    }
    alignedControlLines.push(rawLine);
  }

  if (nonBlankCount === 0) {
    return { kind: 'EMPTY', label: 'EMPTY SCRIPT' };
  }

  const parsed = tokenize(alignedControlLines.join('\n'));
  const firstControlErrorLine = parsed.ok ? null : parsed.diagnostics[0].line;
  if (firstInvalidTransferLine !== null || firstControlErrorLine !== null) {
    const earliestLine =
      firstInvalidTransferLine !== null && firstControlErrorLine !== null
        ? Math.min(firstInvalidTransferLine, firstControlErrorLine)
        : (firstInvalidTransferLine ?? firstControlErrorLine ?? 1);
    return {
      kind: 'INPUT_ERROR',
      label: `INPUT ERROR (line ${earliestLine})`,
    };
  }

  if (nonBlankCount > MAX_OPERATIONS_LIMIT) {
    return {
      kind: 'APPLICATION_LIMIT',
      label: `APPLICATION LIMIT (> ${MAX_OPERATIONS_LIMIT.toLocaleString('en-US')})`,
    };
  }

  if (!parsed.ok) {
    return {
      kind: 'INPUT_ERROR',
      label: `INPUT ERROR (line ${parsed.diagnostics[0].line})`,
    };
  }

  const validation = validate(parsed.operations);
  if (validation.status === 'REJECTED') {
    return {
      kind: 'REJECTED',
      rule: validation.rejection.rule,
      line: validation.rejection.line,
      label: `REJECTED (${validation.rejection.rule} · line ${validation.rejection.line})`,
    };
  }

  if (validation.closure === 'OPEN_SCOPES') {
    return {
      kind: 'OPEN_SCOPES',
      label: 'ACCEPTED · OPEN SCOPES (will block)',
    };
  }

  // Match server/ledgerScript.ts: every TRANSFER must occur inside BEGIN..COMMIT.
  let depth = 0;
  let opIdx = 0;
  let txIdx = 0;
  while (opIdx < parsed.operations.length || txIdx < transferLines.length) {
    const op = parsed.operations[opIdx];
    const txLine = transferLines[txIdx];
    if (op !== undefined && (txLine === undefined || op.line < txLine)) {
      if (op.kind === 'BEGIN') {
        depth += 1;
      } else if (op.kind === 'COMMIT') {
        depth = Math.max(0, depth - 1);
      }
      opIdx += 1;
    } else if (txLine !== undefined) {
      if (depth < 1) {
        return {
          kind: 'INPUT_ERROR',
          label: `INPUT ERROR (line ${txLine})`,
        };
      }
      txIdx += 1;
    }
  }

  return { kind: 'CLOSED', label: 'ACCEPTED · CLOSED' };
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
      set({ healthStatus: 'CHECKING', healthMessage: 'Checking API...' });
      const health = await api.getHealth();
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
        healthMessage: 'Connected to Supabase PostgreSQL (Session Pooler).',
        accounts: accountsResult.accounts,
      });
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
        if (result.status === 'COMMITTED') {
          set({
            isBusy: false,
            lastOutcome: isCurrent ? result : get().lastOutcome,
            accounts:
              result.accounts.length > 0 ? result.accounts : get().accounts,
            healthStatus: 'CONNECTED',
            healthMessage: 'Connected to Supabase PostgreSQL (Session Pooler).',
          });
          return;
        }
        if (result.status === 'DB_RUNTIME_ERROR') {
          set({
            isBusy: false,
            lastOutcome: isCurrent ? result : get().lastOutcome,
            accounts:
              result.accounts.length > 0 ? result.accounts : get().accounts,
          });
          return;
        }
        set({
          isBusy: false,
          lastOutcome: isCurrent ? result : get().lastOutcome,
        });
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
        set({
          isBusy: false,
          accounts: result.accounts,
          healthStatus: 'CONNECTED',
          healthMessage:
            'Demo accounts restored to Alice=1000, Bob=500, Carol=250.',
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

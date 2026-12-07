/**
 * Browser HTTP client for the opt-in TxGuard Live Ledger API (/api/ledger/*).
 * Invariants: gated by VITE_ENABLE_LIVE_LEDGER === 'true' so offline builds
 * make zero network requests.
 */
import { isAccountName, type AccountName } from '../../server/types.ts';
import type { RejectionRuleId } from '../engine/index.ts';

export type LedgerAccount = {
  readonly name: AccountName;
  readonly balance: number;
};

export type ExecutedSqlEntry = {
  readonly line: number;
  readonly label: string;
  readonly sql: string;
  readonly params: readonly (string | number)[];
  readonly status: 'EXECUTED' | 'FAILED';
};

export type LedgerHealthResponse = {
  readonly ok: boolean;
  readonly configured: boolean;
  readonly connected: boolean;
  readonly error?: string;
};

export type LedgerAccountsResult =
  | { readonly ok: true; readonly accounts: readonly LedgerAccount[] }
  | { readonly ok: false; readonly status: number; readonly error: string };

export type LedgerBlockedReason =
  'INPUT_ERROR' | 'APPLICATION_LIMIT' | 'REJECTED' | 'OPEN_SCOPES';

export type LedgerExecuteResult =
  | {
      readonly status: 'COMMITTED';
      readonly accounts: readonly LedgerAccount[];
      readonly executedSql: readonly ExecutedSqlEntry[];
      readonly controlSource: string;
    }
  | {
      readonly status: 'BLOCKED';
      readonly reason: LedgerBlockedReason;
      readonly message: string;
      readonly controlSource: string;
      readonly rejectionRule?: RejectionRuleId;
      readonly rejectionLine?: number;
    }
  | {
      readonly status: 'DB_RUNTIME_ERROR';
      readonly message: string;
      readonly pgCode: string | null;
      readonly rolledBack: boolean;
      readonly accounts: readonly LedgerAccount[];
      readonly executedSql: readonly ExecutedSqlEntry[];
      readonly controlSource: string;
    }
  | {
      readonly status: 'ERROR';
      readonly httpStatus: number;
      readonly error: string;
    };

export type LedgerApi = {
  readonly getHealth: () => Promise<LedgerHealthResponse>;
  readonly getAccounts: () => Promise<LedgerAccountsResult>;
  readonly resetAccounts: () => Promise<LedgerAccountsResult>;
  readonly executeScript: (source: string) => Promise<LedgerExecuteResult>;
};

export function isLiveLedgerEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_LIVE_LEDGER === 'true';
}

type FetchLike = typeof globalThis.fetch;

async function parseJsonSafe(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function extractString(record: Record<string, unknown> | null, key: string) {
  const value = record?.[key];
  return typeof value === 'string' ? value : null;
}

function extractAccounts(
  record: Record<string, unknown> | null,
): readonly LedgerAccount[] {
  const raw = record?.['accounts'];
  if (!Array.isArray(raw)) {
    return [];
  }
  const accounts: LedgerAccount[] = [];
  for (const item of raw) {
    const row = asRecord(item);
    const name = row?.['name'];
    const balance = row?.['balance'];
    if (
      typeof name === 'string' &&
      isAccountName(name) &&
      typeof balance === 'number' &&
      Number.isFinite(balance)
    ) {
      accounts.push({ name, balance });
    }
  }
  return accounts;
}

function extractExecutedSql(
  record: Record<string, unknown> | null,
): readonly ExecutedSqlEntry[] {
  const raw = record?.['executedSql'];
  if (!Array.isArray(raw)) {
    return [];
  }
  const entries: ExecutedSqlEntry[] = [];
  for (const item of raw) {
    const row = asRecord(item);
    const line = row?.['line'];
    const label = row?.['label'];
    const sql = row?.['sql'];
    const params = row?.['params'];
    const status = row?.['status'];
    if (
      typeof line === 'number' &&
      typeof label === 'string' &&
      typeof sql === 'string' &&
      Array.isArray(params) &&
      (status === 'EXECUTED' || status === 'FAILED')
    ) {
      entries.push({
        line,
        label,
        sql,
        params: params.filter(
          (p): p is string | number =>
            typeof p === 'string' || typeof p === 'number',
        ),
        status,
      });
    }
  }
  return entries;
}

export function createLedgerApi(options?: {
  readonly enabled?: () => boolean;
  readonly fetchImpl?: FetchLike;
}): LedgerApi {
  const checkEnabled = options?.enabled ?? isLiveLedgerEnabled;
  const fetchFn: FetchLike =
    options?.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));

  const disabledError = 'Live Ledger is disabled (VITE_ENABLE_LIVE_LEDGER).';

  return {
    async getHealth(): Promise<LedgerHealthResponse> {
      if (!checkEnabled()) {
        return {
          ok: false,
          configured: false,
          connected: false,
          error: disabledError,
        };
      }
      try {
        const res = await fetchFn('/api/ledger/health');
        const body = asRecord(await parseJsonSafe(res));
        if (body === null) {
          return {
            ok: false,
            configured: false,
            connected: false,
            error: `Ledger API returned HTTP ${res.status}. Start npm run server.`,
          };
        }
        const errorMessage =
          extractString(body, 'error') ??
          (!res.ok
            ? `Ledger API health check failed (HTTP ${res.status}).`
            : undefined);
        return {
          ok: res.ok && body['ok'] === true,
          configured: body['configured'] === true,
          connected: body['connected'] === true,
          error: errorMessage,
        };
      } catch {
        return {
          ok: false,
          configured: false,
          connected: false,
          error: 'Could not reach /api/ledger/health. Start npm run server.',
        };
      }
    },

    async getAccounts(): Promise<LedgerAccountsResult> {
      if (!checkEnabled()) {
        return { ok: false, status: 0, error: disabledError };
      }
      try {
        const res = await fetchFn('/api/ledger/accounts');
        const body = asRecord(await parseJsonSafe(res));
        if (!res.ok) {
          return {
            ok: false,
            status: res.status,
            error:
              extractString(body, 'error') ??
              `Failed to load accounts (HTTP ${res.status}).`,
          };
        }
        return { ok: true, accounts: extractAccounts(body) };
      } catch {
        return {
          ok: false,
          status: 0,
          error: 'Could not reach /api/ledger/accounts.',
        };
      }
    },

    async resetAccounts(): Promise<LedgerAccountsResult> {
      if (!checkEnabled()) {
        return { ok: false, status: 0, error: disabledError };
      }
      try {
        const res = await fetchFn('/api/ledger/reset', { method: 'POST' });
        const body = asRecord(await parseJsonSafe(res));
        if (!res.ok) {
          return {
            ok: false,
            status: res.status,
            error:
              extractString(body, 'error') ??
              `Failed to reset accounts (HTTP ${res.status}).`,
          };
        }
        return { ok: true, accounts: extractAccounts(body) };
      } catch {
        return {
          ok: false,
          status: 0,
          error: 'Could not reach /api/ledger/reset.',
        };
      }
    },

    async executeScript(source: string): Promise<LedgerExecuteResult> {
      if (!checkEnabled()) {
        return { status: 'ERROR', httpStatus: 0, error: disabledError };
      }
      try {
        const res = await fetchFn('/api/ledger/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source }),
        });
        const body = asRecord(await parseJsonSafe(res));

        if (res.status === 200 && body?.['status'] === 'COMMITTED') {
          return {
            status: 'COMMITTED',
            accounts: extractAccounts(body),
            executedSql: extractExecutedSql(body),
            controlSource: extractString(body, 'controlSource') ?? '',
          };
        }

        if (res.status === 422 && body?.['status'] === 'BLOCKED') {
          const rawReason = extractString(body, 'reason');
          const reason: LedgerBlockedReason =
            rawReason === 'INPUT_ERROR' ||
            rawReason === 'APPLICATION_LIMIT' ||
            rawReason === 'REJECTED' ||
            rawReason === 'OPEN_SCOPES'
              ? rawReason
              : 'INPUT_ERROR';
          const validation = asRecord(body['validation']);
          const rejection = asRecord(validation?.['rejection']);
          const ruleRaw = extractString(rejection, 'rule');
          const rejectionRule =
            ruleRaw === 'R2b' ||
            ruleRaw === 'R4' ||
            ruleRaw === 'R5' ||
            ruleRaw === 'R12' ||
            ruleRaw === 'R13'
              ? ruleRaw
              : undefined;
          const rejectionLine =
            typeof rejection?.['line'] === 'number'
              ? rejection['line']
              : undefined;
          return {
            status: 'BLOCKED',
            reason,
            message:
              extractString(body, 'message') ??
              'Blocked by TxGuard DPDA pre-execution gate.',
            controlSource: extractString(body, 'controlSource') ?? '',
            rejectionRule,
            rejectionLine,
          };
        }

        if (res.status === 409 && body?.['status'] === 'DB_RUNTIME_ERROR') {
          return {
            status: 'DB_RUNTIME_ERROR',
            message:
              extractString(body, 'message') ??
              'PostgreSQL rejected the transaction and rolled back.',
            pgCode: extractString(body, 'pgCode'),
            rolledBack: body['rolledBack'] === true,
            accounts: extractAccounts(body),
            executedSql: extractExecutedSql(body),
            controlSource: extractString(body, 'controlSource') ?? '',
          };
        }

        return {
          status: 'ERROR',
          httpStatus: res.status,
          error:
            extractString(body, 'error') ??
            `Execution request failed (HTTP ${res.status}).`,
        };
      } catch {
        return {
          status: 'ERROR',
          httpStatus: 0,
          error: 'Could not reach /api/ledger/execute. Start npm run server.',
        };
      }
    },
  };
}

export const ledgerApi: LedgerApi = createLedgerApi();

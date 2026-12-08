import { describe, expect, it, vi } from 'vitest';
import { LEDGER_EXAMPLES } from '../data/ledgerExamples.ts';
import {
  createLedgerApi,
  type LedgerAccount,
  type LedgerApi,
} from '../services/ledgerApi.ts';
import {
  createLedgerStore,
  previewClientGuard,
  projectControlLines,
} from './ledgerStore.ts';

const SEED_ACCOUNTS: readonly LedgerAccount[] = [
  { name: 'Alice', balance: 1000 },
  { name: 'Bob', balance: 500 },
  { name: 'Carol', balance: 250 },
];

describe('ledgerStore helpers', () => {
  it('projects only DPDA control lines and strips TRANSFER actions and blanks', () => {
    const l01 = LEDGER_EXAMPLES[0];
    expect(projectControlLines(l01.source)).toBe(
      [
        'BEGIN',
        'SAVE(a)',
        'SAVE(b)',
        'ROLLBACK(a)',
        'RELEASE(a)',
        'COMMIT',
      ].join('\n'),
    );
  });

  it('previews CLOSED, REJECTED, OPEN_SCOPES, INPUT_ERROR, EMPTY, and APPLICATION_LIMIT via pure src/engine', () => {
    expect(previewClientGuard('   \n  ').kind).toBe('EMPTY');
    expect(previewClientGuard(LEDGER_EXAMPLES[0].source).kind).toBe('CLOSED');

    const g06 = previewClientGuard(LEDGER_EXAMPLES[1].source);
    expect(g06.kind).toBe('REJECTED');
    if (g06.kind === 'REJECTED') {
      expect(g06.rule).toBe('R4');
      expect(g06.line).toBe(4);
    }

    const g12 = previewClientGuard(LEDGER_EXAMPLES[2].source);
    expect(g12.kind).toBe('REJECTED');
    if (g12.kind === 'REJECTED') {
      expect(g12.rule).toBe('R12');
    }

    expect(previewClientGuard(LEDGER_EXAMPLES[3].source).kind).toBe(
      'OPEN_SCOPES',
    );
    expect(
      previewClientGuard('BEGIN\nDROP TABLE demo_accounts;\nCOMMIT').kind,
    ).toBe('INPUT_ERROR');
    expect(previewClientGuard('TRANSFER(Alice, Bob, 100)').kind).toBe(
      'INPUT_ERROR',
    );
    expect(
      previewClientGuard('BEGIN\nTRANSFER(Alice, Bob, -50)\nCOMMIT').kind,
    ).toBe('INPUT_ERROR');
    expect(
      previewClientGuard(
        'BEGIN\nTRANSFER(Alice, Bob, 10); DROP TABLE demo_accounts;\nCOMMIT',
      ).kind,
    ).toBe('INPUT_ERROR');

    const overCap = [
      'BEGIN',
      ...Array(999).fill('TRANSFER(Alice, Bob, 1)'),
      'COMMIT',
    ].join('\n');
    expect(previewClientGuard(overCap).kind).toBe('APPLICATION_LIMIT');
  });
});

describe('createLedgerApi', () => {
  it('makes zero fetch calls when disabled', async () => {
    const fetchSpy = vi.fn();
    const api = createLedgerApi({
      enabled: () => false,
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });

    const health = await api.getHealth();
    expect(health.ok).toBe(false);
    const accounts = await api.getAccounts();
    expect(accounts.ok).toBe(false);
    const reset = await api.resetAccounts();
    expect(reset.ok).toBe(false);
    const exec = await api.executeScript('BEGIN\nCOMMIT');
    expect(exec.status).toBe('ERROR');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('parses 200 COMMITTED, 422 BLOCKED, and 409 DB_RUNTIME_ERROR responses', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'COMMITTED',
            accounts: [{ name: 'Alice', balance: 800 }],
            executedSql: [
              {
                line: 1,
                label: 'BEGIN',
                sql: 'BEGIN',
                params: [],
                status: 'EXECUTED',
              },
            ],
            controlSource: 'BEGIN\nCOMMIT',
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'BLOCKED',
            reason: 'REJECTED',
            message: 'Blocked R4',
            controlSource: 'BEGIN\nSAVE(a)\nCOMMIT',
            validation: { rejection: { rule: 'R4', line: 4 } },
          }),
          { status: 422 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 'DB_RUNTIME_ERROR',
            message: 'check violation',
            pgCode: '23514',
            rolledBack: true,
            accounts: SEED_ACCOUNTS,
            executedSql: [],
            controlSource: 'BEGIN\nCOMMIT',
          }),
          { status: 409 },
        ),
      );

    const api = createLedgerApi({
      enabled: () => true,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const ok = await api.executeScript('BEGIN\nCOMMIT');
    expect(ok.status).toBe('COMMITTED');

    const blocked = await api.executeScript('BEGIN\nSAVE(a)\nCOMMIT');
    expect(blocked.status).toBe('BLOCKED');
    if (blocked.status === 'BLOCKED') {
      expect(blocked.reason).toBe('REJECTED');
      expect(blocked.message).toBe('Blocked R4');
    }

    const dbErr = await api.executeScript(
      'BEGIN\nTRANSFER(Alice, Bob, 5000)\nCOMMIT',
    );
    expect(dbErr.status).toBe('DB_RUNTIME_ERROR');
    if (dbErr.status === 'DB_RUNTIME_ERROR') {
      expect(dbErr.pgCode).toBe('23514');
      expect(dbErr.rolledBack).toBe(true);
    }
  });

  it('handles network rejections and non-JSON 502 proxy errors cleanly on health and execute', async () => {
    const failingFetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        new Response('<html>Bad Gateway</html>', { status: 502 }),
      )
      .mockResolvedValueOnce(
        new Response('<html>Bad Gateway</html>', { status: 502 }),
      );

    const api = createLedgerApi({
      enabled: () => true,
      fetchImpl: failingFetch as unknown as typeof fetch,
    });

    const healthNetworkErr = await api.getHealth();
    expect(healthNetworkErr.ok).toBe(false);
    expect(healthNetworkErr.error).toContain('npm run server');

    const healthProxyErr = await api.getHealth();
    expect(healthProxyErr.ok).toBe(false);
    expect(healthProxyErr.configured).toBe(false);
    expect(healthProxyErr.error).toContain('HTTP 502');
    expect(healthProxyErr.error).toContain('npm run server');

    const exec = await api.executeScript('BEGIN\nCOMMIT');
    expect(exec.status).toBe('ERROR');
    if (exec.status === 'ERROR') {
      expect(exec.httpStatus).toBe(502);
    }
  });

  it('validates JSON accounts payloads on getAccounts and resetAccounts and sends JSON Content-Type on reset', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accounts: SEED_ACCOUNTS }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response('<html>SPA fallback</html>', { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'DATABASE_URL unset' }), {
          status: 503,
        }),
      )
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accounts: SEED_ACCOUNTS }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response('<html>SPA fallback</html>', { status: 200 }),
      );

    const api = createLedgerApi({
      enabled: () => true,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    expect(await api.getAccounts()).toEqual({
      ok: true,
      accounts: SEED_ACCOUNTS,
    });
    expect(await api.getAccounts()).toEqual({
      ok: false,
      status: 200,
      error: 'Invalid JSON response from /api/ledger/accounts.',
    });
    expect(await api.getAccounts()).toEqual({
      ok: false,
      status: 503,
      error: 'DATABASE_URL unset',
    });
    expect(await api.getAccounts()).toEqual({
      ok: false,
      status: 0,
      error: 'Could not reach /api/ledger/accounts.',
    });

    expect(await api.resetAccounts()).toEqual({
      ok: true,
      accounts: SEED_ACCOUNTS,
    });
    expect(mockFetch).toHaveBeenNthCalledWith(5, '/api/ledger/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(await api.resetAccounts()).toEqual({
      ok: false,
      status: 200,
      error: 'Invalid JSON response from /api/ledger/reset.',
    });
  });
});

describe('createLedgerStore', () => {
  it('refreshes status, executes COMMITTED and BLOCKED runs, and resets accounts', async () => {
    const api: LedgerApi = {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        configured: true,
        connected: true,
      }),
      getAccounts: vi.fn().mockResolvedValue({
        ok: true,
        accounts: SEED_ACCOUNTS,
      }),
      resetAccounts: vi.fn().mockResolvedValue({
        ok: true,
        accounts: SEED_ACCOUNTS,
      }),
      executeScript: vi
        .fn()
        .mockResolvedValueOnce({
          status: 'COMMITTED',
          accounts: [
            { name: 'Alice', balance: 800 },
            { name: 'Bob', balance: 700 },
            { name: 'Carol', balance: 250 },
          ],
          executedSql: [
            {
              line: 1,
              label: 'BEGIN',
              sql: 'BEGIN',
              params: [],
              status: 'EXECUTED',
            },
          ],
          controlSource: 'BEGIN\nCOMMIT',
        })
        .mockResolvedValueOnce({
          status: 'BLOCKED',
          reason: 'REJECTED',
          message: 'Blocked at line 4 (R4).',
          controlSource: 'BEGIN\nSAVE(a)\nCOMMIT',
        }),
    };

    const store = createLedgerStore(api);
    await store.getState().refreshStatus();
    expect(store.getState().healthStatus).toBe('CONNECTED');
    expect(store.getState().accounts).toEqual(SEED_ACCOUNTS);

    await store.getState().execute();
    expect(store.getState().lastOutcome.status).toBe('COMMITTED');
    expect(store.getState().accounts[0]?.balance).toBe(800);

    const l02 = LEDGER_EXAMPLES[1];
    store.getState().loadPreset(l02);
    expect(store.getState().lastOutcome.status).toBe('IDLE');

    await store.getState().execute();
    expect(store.getState().lastOutcome.status).toBe('BLOCKED');

    await store.getState().resetAccounts();
    expect(store.getState().accounts).toEqual(SEED_ACCOUNTS);
    expect(store.getState().lastOutcome.status).toBe('IDLE');
  });

  it('reports UNCONFIGURED when server has no DATABASE_URL', async () => {
    const api: LedgerApi = {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        configured: false,
        connected: false,
      }),
      getAccounts: vi.fn(),
      resetAccounts: vi.fn(),
      executeScript: vi.fn(),
    };

    const store = createLedgerStore(api);
    await store.getState().refreshStatus();
    expect(store.getState().healthStatus).toBe('UNCONFIGURED');
    expect(api.getAccounts).not.toHaveBeenCalled();
  });

  it('ignores stale execute() outcome when source changes mid-flight', async () => {
    let resolveExecute!: (value: {
      readonly status: 'BLOCKED';
      readonly reason: 'REJECTED';
      readonly message: string;
      readonly controlSource: string;
    }) => void;
    const pending = new Promise<{
      readonly status: 'BLOCKED';
      readonly reason: 'REJECTED';
      readonly message: string;
      readonly controlSource: string;
    }>((resolve) => {
      resolveExecute = resolve;
    });

    const api: LedgerApi = {
      getHealth: vi.fn(),
      getAccounts: vi.fn(),
      resetAccounts: vi.fn(),
      executeScript: vi.fn().mockReturnValue(pending),
    };

    const store = createLedgerStore(api);
    const runPromise = store.getState().execute();
    store.getState().setSource('BEGIN\nCOMMIT');
    resolveExecute({
      status: 'BLOCKED',
      reason: 'REJECTED',
      message: 'Stale error',
      controlSource: 'BEGIN\nSAVE(a)\nCOMMIT',
    });
    await runPromise;

    expect(store.getState().isBusy).toBe(false);
    expect(store.getState().lastOutcome.status).toBe('IDLE');
  });

  it('restores connected health after a failed transaction returns balances during refresh', async () => {
    let resolveAccounts!: (
      result: Awaited<ReturnType<LedgerApi['getAccounts']>>,
    ) => void;
    const pendingAccounts = new Promise<
      Awaited<ReturnType<LedgerApi['getAccounts']>>
    >((resolve) => {
      resolveAccounts = resolve;
    });
    const api: LedgerApi = {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        configured: true,
        connected: true,
      }),
      getAccounts: vi.fn().mockReturnValue(pendingAccounts),
      resetAccounts: vi.fn(),
      executeScript: vi.fn<LedgerApi['executeScript']>().mockResolvedValue({
        status: 'DB_RUNTIME_ERROR',
        message: 'Insufficient balance.',
        pgCode: '23514',
        rolledBack: true,
        accounts: SEED_ACCOUNTS,
        executedSql: [],
        controlSource: 'BEGIN\nCOMMIT',
      }),
    };

    const store = createLedgerStore(api);
    const refresh = store.getState().refreshStatus();
    await store.getState().execute();
    resolveAccounts({ ok: true, accounts: [{ name: 'Alice', balance: 900 }] });
    await refresh;

    expect(store.getState()).toMatchObject({
      healthStatus: 'CONNECTED',
      accounts: SEED_ACCOUNTS,
      lastOutcome: { status: 'DB_RUNTIME_ERROR' },
    });
  });

  it('prevents stale refreshStatus from overwriting newer execute balances and handles rejections cleanly', async () => {
    let resolveAccounts!: (value: {
      readonly ok: true;
      readonly accounts: readonly LedgerAccount[];
    }) => void;
    const pendingAccounts = new Promise<{
      readonly ok: true;
      readonly accounts: readonly LedgerAccount[];
    }>((resolve) => {
      resolveAccounts = resolve;
    });

    const api: LedgerApi = {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        configured: true,
        connected: true,
      }),
      getAccounts: vi.fn().mockReturnValue(pendingAccounts),
      resetAccounts: vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        error: 'DATABASE_URL is not configured.',
      }),
      executeScript: vi.fn().mockResolvedValue({
        status: 'COMMITTED',
        accounts: [
          { name: 'Alice', balance: 800 },
          { name: 'Bob', balance: 700 },
          { name: 'Carol', balance: 250 },
        ],
        executedSql: [],
        controlSource: 'BEGIN\nCOMMIT',
      }),
    };

    const store = createLedgerStore(api);
    const refreshPromise = store.getState().refreshStatus();
    await store.getState().execute();
    expect(store.getState().accounts[0]?.balance).toBe(800);

    resolveAccounts({ ok: true, accounts: SEED_ACCOUNTS });
    await refreshPromise;
    expect(store.getState().accounts[0]?.balance).toBe(800);

    await store.getState().resetAccounts();
    expect(store.getState().lastOutcome.status).toBe('ERROR');

    const throwingApi: LedgerApi = {
      getHealth: vi.fn().mockRejectedValue(new Error('unexpected failure')),
      getAccounts: vi.fn(),
      resetAccounts: vi.fn(),
      executeScript: vi.fn(),
    };
    const errStore = createLedgerStore(throwingApi);
    await errStore.getState().refreshStatus();
    expect(errStore.getState().healthStatus).toBe('ERROR');
    expect(errStore.getState().healthMessage).toBe('unexpected failure');
  });
});

import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  PoolClientLike,
  PoolLike,
  QueryResultLike,
} from './dbExecutor.ts';
import { createLedgerServer } from './index.ts';

function createMockPool(
  options: {
    readonly overdraft?: boolean;
    readonly failQuery?: boolean;
  } = {},
) {
  let connectCount = 0;
  let queryCount = 0;

  const client: PoolClientLike = {
    async query(sql: string): Promise<QueryResultLike> {
      queryCount += 1;
      if (options.overdraft && sql.includes('balance = balance - $1')) {
        const err = new Error('check constraint violation') as Error & {
          code?: string;
        };
        err.code = '23514';
        throw err;
      }
      if (sql.startsWith('SELECT name, balance')) {
        return {
          rows: [
            { name: 'Alice', balance: 800 },
            { name: 'Bob', balance: 700 },
            { name: 'Carol', balance: 250 },
          ],
        };
      }
      return { rows: [] };
    },
    release() {},
  };

  const pool: PoolLike = {
    async connect() {
      connectCount += 1;
      return client;
    },
    async query(sql: string): Promise<QueryResultLike> {
      queryCount += 1;
      if (options.failQuery) {
        throw new Error(
          'postgresql://secret-user:secret-pass@internal-host:5432/postgres connection refused',
        );
      }
      if (sql.startsWith('SELECT name, balance')) {
        return {
          rows: [
            { name: 'Alice', balance: 1000 },
            { name: 'Bob', balance: 500 },
            { name: 'Carol', balance: 250 },
          ],
        };
      }
      return { rows: [{ '?column?': 1 }] };
    },
    async end() {},
  };

  return {
    pool,
    getConnectCount: () => connectCount,
    getQueryCount: () => queryCount,
  };
}

async function startTestServer(pool: PoolLike | null) {
  const server = createLedgerServer({ pool, databaseUrl: '' });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  return { server, baseUrl };
}

describe('ledger HTTP server', () => {
  const openServers: ReturnType<typeof createLedgerServer>[] = [];

  afterEach(async () => {
    while (openServers.length > 0) {
      const server = openServers.pop();
      if (server) {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    }
  });

  it('returns 200 on health, accounts, reset, and valid G08 execute', async () => {
    const mock = createMockPool();
    const { server, baseUrl } = await startTestServer(mock.pool);
    openServers.push(server);

    const health = await fetch(`${baseUrl}/api/ledger/health`);
    expect(health.status).toBe(200);
    expect(health.headers.get('cache-control')).toBe('no-store');
    expect(await health.json()).toEqual({
      ok: true,
      configured: true,
      connected: true,
    });

    const accounts = await fetch(`${baseUrl}/api/ledger/accounts`);
    expect(accounts.status).toBe(200);
    expect(await accounts.json()).toEqual({
      accounts: [
        { name: 'Alice', balance: 1000 },
        { name: 'Bob', balance: 500 },
        { name: 'Carol', balance: 250 },
      ],
    });

    const reset = await fetch(`${baseUrl}/api/ledger/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(reset.status).toBe(200);
    expect(mock.getConnectCount()).toBe(1);

    const res = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: ['BEGIN', 'TRANSFER(Alice, Bob, 200)', 'COMMIT'].join('\n'),
      }),
    });

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      status: string;
      accounts: { name: string; balance: number }[];
    };
    expect(json.status).toBe('COMMITTED');
    expect(json.accounts[0]).toEqual({ name: 'Alice', balance: 800 });
    expect(mock.getConnectCount()).toBe(2);
  });

  it('returns 422 with zero DB calls when DPDA blocks G06', async () => {
    const mock = createMockPool();
    const { server, baseUrl } = await startTestServer(mock.pool);
    openServers.push(server);

    const res = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: [
          'BEGIN',
          'TRANSFER(Alice, Bob, 100)',
          'SAVE(a)',
          'COMMIT',
        ].join('\n'),
      }),
    });

    expect(res.status).toBe(422);
    const json = (await res.json()) as { status: string; reason: string };
    expect(json.status).toBe('BLOCKED');
    expect(json.reason).toBe('REJECTED');
    expect(mock.getConnectCount()).toBe(0);
    expect(mock.getQueryCount()).toBe(0);
  });

  it('returns 409 on DB runtime overdraft rollback', async () => {
    const mock = createMockPool({ overdraft: true });
    const { server, baseUrl } = await startTestServer(mock.pool);
    openServers.push(server);

    const res = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: ['BEGIN', 'TRANSFER(Alice, Bob, 5000)', 'COMMIT'].join('\n'),
      }),
    });

    expect(res.status).toBe(409);
    const json = (await res.json()) as { status: string; rolledBack: boolean };
    expect(json.status).toBe('DB_RUNTIME_ERROR');
    expect(json.rolledBack).toBe(true);
  });

  it('returns 503 on health and 500 sanitized errors when database is unreachable', async () => {
    const consoleSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const mock = createMockPool({ failQuery: true });
    const { server, baseUrl } = await startTestServer(mock.pool);
    openServers.push(server);

    const health = await fetch(`${baseUrl}/api/ledger/health`);
    expect(health.status).toBe(503);
    expect(await health.json()).toEqual({
      ok: false,
      configured: true,
      connected: false,
      error: 'Database unreachable or demo_accounts table is missing.',
    });

    const accounts = await fetch(`${baseUrl}/api/ledger/accounts`);
    expect(accounts.status).toBe(500);
    const body = (await accounts.json()) as { error: string };
    expect(body.error).toBe('Internal database or server error.');
    expect(body.error).not.toContain('secret-pass');
    expect(consoleSpy.mock.calls.flat().join(' ')).not.toContain('secret-pass');
    consoleSpy.mockRestore();
  });

  it('returns 503 when DATABASE_URL is unset and 404 on unknown routes', async () => {
    const { server, baseUrl } = await startTestServer(null);
    openServers.push(server);

    const health = await fetch(`${baseUrl}/api/ledger/health`);
    expect(health.status).toBe(200);
    expect(health.headers.get('cache-control')).toBe('no-store');
    expect(await health.json()).toEqual({
      ok: true,
      configured: false,
      connected: false,
    });

    const accounts = await fetch(`${baseUrl}/api/ledger/accounts`);
    expect(accounts.status).toBe(503);

    const reset = await fetch(`${baseUrl}/api/ledger/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    expect(reset.status).toBe(503);

    const execute = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: ['BEGIN', 'TRANSFER(Alice, Bob, 10)', 'COMMIT'].join('\n'),
      }),
    });
    expect(execute.status).toBe(503);

    const missing = await fetch(`${baseUrl}/api/ledger/does-not-exist`);
    expect(missing.status).toBe(404);
  });

  it('returns 400 on empty/invalid JSON and 413 with Connection: close on payloads > 64 KB', async () => {
    const mock = createMockPool();
    const { server, baseUrl } = await startTestServer(mock.pool);
    openServers.push(server);

    const emptyBody = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '',
    });
    expect(emptyBody.status).toBe(400);

    const badJson = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad',
    });
    expect(badJson.status).toBe(400);

    const missingSource = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nope: true }),
    });
    expect(missingSource.status).toBe(400);

    const oversized = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'A'.repeat(70 * 1024) }),
    });
    expect(oversized.status).toBe(413);
    expect(oversized.headers.get('connection')).toBe('close');

    // Also verify chunked requests without Content-Length cannot bypass the 64 KB cap.
    const chunkedStatus = await new Promise<number>((resolve, reject) => {
      const req = httpRequest(
        `${baseUrl}/api/ledger/execute`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Transfer-Encoding': 'chunked',
          },
        },
        (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        },
      );
      req.on('error', reject);
      req.write(`{"source":"${'A'.repeat(40 * 1024)}`);
      req.end(`${'B'.repeat(30 * 1024)}"}`);
    });
    expect(chunkedStatus).toBe(413);
  });

  it('rejects cross-origin POST requests (403) and non-JSON Content-Type (415) without touching DB', async () => {
    const mock = createMockPool();
    const { server, baseUrl } = await startTestServer(mock.pool);
    openServers.push(server);

    const crossOriginExec = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: {
        Origin: 'https://evil.example',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ source: 'BEGIN\nCOMMIT' }),
    });
    expect(crossOriginExec.status).toBe(403);

    const crossOriginReset = await fetch(`${baseUrl}/api/ledger/reset`, {
      method: 'POST',
      headers: {
        Origin: 'https://evil.example',
        'Content-Type': 'application/json',
      },
    });
    expect(crossOriginReset.status).toBe(403);

    const plainTextExec = await fetch(`${baseUrl}/api/ledger/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ source: 'BEGIN\nCOMMIT' }),
    });
    expect(plainTextExec.status).toBe(415);

    const headerlessReset = await fetch(`${baseUrl}/api/ledger/reset`, {
      method: 'POST',
    });
    expect(headerlessReset.status).toBe(415);

    const localOriginReset = await fetch(`${baseUrl}/api/ledger/reset`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:5173',
        'Content-Type': 'application/json',
      },
    });
    expect(localOriginReset.status).toBe(200);
    expect(mock.getConnectCount()).toBe(1);
  });

  it('creates and cleanly closes an owned pg pool from databaseUrl on server.close()', async () => {
    const server = createLedgerServer({
      databaseUrl: 'postgresql://postgres:pw@127.0.0.1:5432/postgres',
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('rejects Supabase Transaction Pooler port 6543 when creating server from databaseUrl', () => {
    expect(() =>
      createLedgerServer({
        databaseUrl:
          'postgresql://postgres.ref:pw@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres',
      }),
    ).toThrow(/port 6543/i);
  });
});

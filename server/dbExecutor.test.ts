import { describe, expect, it, vi } from 'vitest';
import {
  checkDatabaseHealth,
  createPgPool,
  executeGuardedPlan,
  getAccounts,
  redactDatabaseCredentials,
  resetAccounts,
  resolvePoolConfig,
  shouldUseSsl,
} from './dbExecutor.ts';
import type {
  PoolClientLike,
  PoolLike,
  QueryResultLike,
} from './dbExecutor.ts';
import { evaluateLedgerScript } from './ledgerScript.ts';
import { translateStepsToSql } from './sqlTranslator.ts';

type RecordedQuery = {
  readonly sql: string;
  readonly params?: readonly unknown[];
};

const SEED_ROWS = [
  { name: 'Alice', balance: 1000 },
  { name: 'Bob', balance: 500 },
  { name: 'Carol', balance: 250 },
] as const;

function createFakePool(
  options: {
    readonly failOnSql?: (
      sql: string,
      params?: readonly unknown[],
    ) => Error | null;
    readonly failRollback?: boolean;
    readonly rows?: readonly Record<string, unknown>[];
    readonly updateRowCount?: number;
  } = {},
) {
  const queries: RecordedQuery[] = [];
  const releaseArgs: (Error | boolean | undefined)[] = [];
  let connectCount = 0;

  const client: PoolClientLike = {
    async query(
      sql: string,
      params?: readonly unknown[],
    ): Promise<QueryResultLike> {
      queries.push({ sql, params });
      if (sql === 'ROLLBACK' && options.failRollback) {
        throw new Error('Connection lost during ROLLBACK');
      }
      const err = options.failOnSql?.(sql, params);
      if (err) {
        throw err;
      }
      if (sql.startsWith('SELECT name, balance')) {
        return { rows: options.rows ?? SEED_ROWS };
      }
      if (
        sql.startsWith('UPDATE demo_accounts') &&
        options.updateRowCount !== undefined
      ) {
        return { rows: [], rowCount: options.updateRowCount };
      }
      return { rows: [] };
    },
    release(err?: Error | boolean) {
      releaseArgs.push(err);
    },
  };

  const pool: PoolLike = {
    async connect() {
      connectCount += 1;
      return client;
    },
    async query(
      sql: string,
      params?: readonly unknown[],
    ): Promise<QueryResultLike> {
      queries.push({ sql, params });
      const err = options.failOnSql?.(sql, params);
      if (err) {
        throw err;
      }
      if (sql.startsWith('SELECT name, balance')) {
        return { rows: options.rows ?? SEED_ROWS };
      }
      if (
        sql.startsWith('UPDATE demo_accounts') &&
        options.updateRowCount !== undefined
      ) {
        return { rows: [], rowCount: options.updateRowCount };
      }
      return { rows: [] };
    },
    async end() {
      return undefined;
    },
  };

  return { pool, queries, releaseArgs, getConnectCount: () => connectCount };
}

describe('dbExecutor pool configuration', () => {
  it('enables SSL for remote Supabase Session Pooler URIs and disables SSL for localhost or sslmode=disable', () => {
    expect(
      shouldUseSsl(
        'postgresql://postgres.ref:pw@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
      ),
    ).toBe(true);
    expect(
      shouldUseSsl('postgresql://postgres:pw@localhost:5432/postgres'),
    ).toBe(false);
    expect(
      shouldUseSsl('postgresql://postgres:pw@127.0.0.1:5432/postgres'),
    ).toBe(false);
    expect(shouldUseSsl('postgresql://postgres:pw@[::1]:5432/postgres')).toBe(
      false,
    );
    expect(
      shouldUseSsl(
        'postgresql://postgres.ref:localhost-pass@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
      ),
    ).toBe(true);
    expect(
      shouldUseSsl(
        'postgresql://postgres.ref:sslmode=disable@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
      ),
    ).toBe(true);
    expect(
      shouldUseSsl(
        'postgresql://postgres.ref:pw@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=disable',
      ),
    ).toBe(false);
  });

  it('builds PoolConfig with 5s query_timeout, preserves sslmode=require compatibility and verify-full, and rejects port 6543', () => {
    const config = resolvePoolConfig(
      'postgresql://postgres.ref:pw@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
    );
    expect(config.query_timeout).toBe(5_000);
    expect(config.ssl).toEqual({ rejectUnauthorized: false });

    const requireConfig = resolvePoolConfig(
      'postgresql://postgres.ref:pw@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=require',
    );
    expect(requireConfig.connectionString).toContain('uselibpqcompat=true');
    expect(requireConfig.ssl).toEqual({ rejectUnauthorized: false });

    const strictConfig = resolvePoolConfig(
      'postgresql://postgres.ref:pw@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=verify-full',
    );
    expect(strictConfig.ssl).toBeUndefined();

    expect(() =>
      resolvePoolConfig(
        'postgresql://postgres.ref:pw@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres',
      ),
    ).toThrow(/port 6543.*port 5432/i);
  });

  it('redacts PostgreSQL URI passwords including slashes and @ without leaking secrets on malformed DATABASE_URL', () => {
    expect(
      redactDatabaseCredentials(
        'connect failed for postgresql://postgres.ref:super/secret@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
      ),
    ).toBe(
      'connect failed for postgresql://postgres.ref:***@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
    );
    expect(
      redactDatabaseCredentials(
        'err postgresql://postgres.ref:my@secret@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres and postgresql://u2:pw2@host2/db',
      ),
    ).toBe(
      'err postgresql://postgres.ref:***@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres and postgresql://u2:***@host2/db',
    );

    let caughtMessage = '';
    try {
      resolvePoolConfig(
        'postgresql://postgres.ref:my@secret@host:badport/postgres',
      );
    } catch (error) {
      caughtMessage = error instanceof Error ? error.message : String(error);
    }
    expect(caughtMessage).toMatch(/Invalid DATABASE_URL/i);
    expect(caughtMessage).not.toContain('my@secret');
    expect(caughtMessage).not.toContain('secret');
  });

  it('creates a pg Pool wrapper and warns when remote TLS verification is relaxed', async () => {
    const warnSpy = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const localPool = createPgPool(
      'postgresql://postgres:pw@127.0.0.1:5432/postgres',
    );
    expect(typeof localPool.connect).toBe('function');
    expect(typeof localPool.query).toBe('function');
    expect(warnSpy).not.toHaveBeenCalled();
    await expect(localPool.end()).resolves.toBeUndefined();

    const remotePool = createPgPool(
      'postgresql://postgres.ref:pw@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
    );
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringMatching(/sslmode=verify-full/i),
    );
    warnSpy.mockRestore();
    await expect(remotePool.end()).resolves.toBeUndefined();
  });
});

describe('dbExecutor', () => {
  it('checks database health and reports connectivity failures safely', async () => {
    const okFake = createFakePool();
    expect(await checkDatabaseHealth(okFake.pool)).toEqual({ ok: true });

    const consoleSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const badFake = createFakePool({
      failOnSql: () => new Error('password authentication failed'),
    });
    const health = await checkDatabaseHealth(badFake.pool);
    consoleSpy.mockRestore();

    expect(health).toEqual({
      ok: false,
      error: 'Database unreachable or demo_accounts table is missing.',
    });
  });

  it('executes a validated G08 plan on one PoolClient with statement timeout and clean release', async () => {
    const script = [
      'BEGIN',
      'TRANSFER(Alice, Bob, 200)',
      'SAVE(a)',
      'TRANSFER(Bob, Carol, 150)',
      'SAVE(b)',
      'ROLLBACK(a)',
      'RELEASE(a)',
      'COMMIT',
    ].join('\n');

    const evaluated = evaluateLedgerScript(script);
    if (evaluated.status !== 'ALLOWED') {
      throw new Error(`Expected ALLOWED script, got ${evaluated.status}`);
    }
    const plan = translateStepsToSql(evaluated.steps);

    const fake = createFakePool({
      rows: [
        { name: 'Alice', balance: 800 },
        { name: 'Bob', balance: 700 },
        { name: 'Carol', balance: 250 },
      ],
    });

    const result = await executeGuardedPlan(fake.pool, plan);
    expect(result.status).toBe('COMMITTED');
    if (result.status !== 'COMMITTED') {
      return;
    }

    expect(fake.getConnectCount()).toBe(1);
    expect(fake.releaseArgs).toEqual([undefined]);
    expect(fake.queries.map((q) => q.sql)).toEqual([
      'BEGIN',
      "SET LOCAL statement_timeout = '5000ms'",
      'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
      'UPDATE demo_accounts SET balance = balance + $1 WHERE name = $2',
      'SAVEPOINT sp_a',
      'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
      'UPDATE demo_accounts SET balance = balance + $1 WHERE name = $2',
      'SAVEPOINT sp_b',
      'ROLLBACK TO SAVEPOINT sp_a',
      'RELEASE SAVEPOINT sp_a',
      'COMMIT',
      'SELECT name, balance FROM demo_accounts ORDER BY name',
    ]);
    expect(result.accounts).toEqual([
      { name: 'Alice', balance: 800 },
      { name: 'Bob', balance: 700 },
      { name: 'Carol', balance: 250 },
    ]);
    expect(result.executedSql).toHaveLength(10);
  });

  it('short-circuits empty statement plans without checking out a PoolClient', async () => {
    const fake = createFakePool();
    const result = await executeGuardedPlan(fake.pool, []);
    expect(result).toEqual({
      status: 'COMMITTED',
      accounts: SEED_ROWS,
      executedSql: [],
    });
    expect(fake.getConnectCount()).toBe(0);
  });

  it('applies SET LOCAL statement_timeout after every top-level BEGIN in sequential transactions', async () => {
    const statements = [
      { line: 1, label: 'BEGIN', sql: 'BEGIN', params: [] },
      {
        line: 2,
        label: 'Debit Alice (-100)',
        sql: 'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
        params: [100, 'Alice'],
      },
      {
        line: 2,
        label: 'Credit Bob (+100)',
        sql: 'UPDATE demo_accounts SET balance = balance + $1 WHERE name = $2',
        params: [100, 'Bob'],
      },
      { line: 3, label: 'COMMIT', sql: 'COMMIT', params: [] },
      { line: 4, label: 'BEGIN', sql: 'BEGIN', params: [] },
      {
        line: 5,
        label: 'Debit Bob (-50)',
        sql: 'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
        params: [50, 'Bob'],
      },
      {
        line: 5,
        label: 'Credit Carol (+50)',
        sql: 'UPDATE demo_accounts SET balance = balance + $1 WHERE name = $2',
        params: [50, 'Carol'],
      },
      { line: 6, label: 'COMMIT', sql: 'COMMIT', params: [] },
    ] as const;

    const fake = createFakePool();
    const result = await executeGuardedPlan(fake.pool, statements);
    expect(result.status).toBe('COMMITTED');

    const timeoutCalls = fake.queries.filter(
      (q) => q.sql === "SET LOCAL statement_timeout = '5000ms'",
    );
    expect(timeoutCalls).toHaveLength(2);
    expect(fake.releaseArgs).toEqual([undefined]);
  });

  it('rolls back and returns DB_RUNTIME_ERROR on mid-transaction overdraft constraint failure', async () => {
    const script = ['BEGIN', 'TRANSFER(Alice, Bob, 5000)', 'COMMIT'].join('\n');
    const evaluated = evaluateLedgerScript(script);
    if (evaluated.status !== 'ALLOWED') {
      throw new Error(`Expected ALLOWED script, got ${evaluated.status}`);
    }

    const fake = createFakePool({
      failOnSql: (sql) => {
        if (sql.includes('balance = balance - $1')) {
          const err = new Error(
            'new row for relation "demo_accounts" violates check constraint "demo_accounts_balance_check"',
          ) as Error & { code?: string };
          err.code = '23514';
          return err;
        }
        return null;
      },
    });

    const result = await executeGuardedPlan(
      fake.pool,
      translateStepsToSql(evaluated.steps),
    );
    expect(result.status).toBe('DB_RUNTIME_ERROR');
    if (result.status !== 'DB_RUNTIME_ERROR') {
      return;
    }

    expect(result.pgCode).toBe('23514');
    expect(result.rolledBack).toBe(true);
    expect(result.executedSql.at(-1)?.label).toBe('Debit Alice (-5000)');
    expect(result.executedSql.at(-1)?.status).toBe('FAILED');
    expect(result.accounts).toEqual(SEED_ROWS);
    expect(fake.queries.map((q) => q.sql)).toEqual([
      'BEGIN',
      "SET LOCAL statement_timeout = '5000ms'",
      'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
      'ROLLBACK',
      'SELECT name, balance FROM demo_accounts ORDER BY name',
    ]);
    expect(fake.releaseArgs).toEqual([undefined]);
  });

  it('destroys and releases the client safely even when ROLLBACK throws', async () => {
    const script = ['BEGIN', 'TRANSFER(Alice, Bob, 5000)', 'COMMIT'].join('\n');
    const evaluated = evaluateLedgerScript(script);
    if (evaluated.status !== 'ALLOWED') {
      throw new Error(`Expected ALLOWED script, got ${evaluated.status}`);
    }

    const fake = createFakePool({
      failOnSql: (sql) =>
        sql.includes('balance = balance - $1')
          ? new Error('check violation')
          : null,
      failRollback: true,
    });

    const result = await executeGuardedPlan(
      fake.pool,
      translateStepsToSql(evaluated.steps),
    );
    expect(result.status).toBe('DB_RUNTIME_ERROR');
    if (result.status !== 'DB_RUNTIME_ERROR') {
      return;
    }

    expect(result.rolledBack).toBe(false);
    expect(result.accounts).toEqual([]);
    expect(fake.releaseArgs).toEqual([true]);
  });

  it('reads, normalizes string balances, filters unknown rows, and resets demo_accounts cleanly', async () => {
    const fake = createFakePool({
      rows: [
        { name: 'Alice', balance: '1000' },
        { name: 'Dave', balance: 999 },
        { name: 'Bob', balance: 'not-a-number' },
        { name: 'Carol', balance: 250 },
      ],
    });
    const fetched = await getAccounts(fake.pool);
    expect(fetched).toEqual([
      { name: 'Alice', balance: 1000 },
      { name: 'Carol', balance: 250 },
    ]);

    const cleanFake = createFakePool();
    const reset = await resetAccounts(cleanFake.pool);
    expect(reset).toEqual(SEED_ROWS);
    expect(cleanFake.releaseArgs).toEqual([undefined]);
  });

  it('rolls back and releases cleanly when resetAccounts fails mid-transaction', async () => {
    const failReset = createFakePool({
      failOnSql: (sql) =>
        sql.startsWith('INSERT INTO demo_accounts')
          ? new Error('write lock timeout')
          : null,
    });

    await expect(resetAccounts(failReset.pool)).rejects.toThrow(
      /write lock timeout/,
    );
    expect(failReset.queries.map((q) => q.sql)).toContain('ROLLBACK');
    expect(failReset.releaseArgs).toEqual([undefined]);

    const failResetAndRollback = createFakePool({
      failOnSql: (sql) =>
        sql.startsWith('INSERT INTO demo_accounts')
          ? new Error('write lock timeout')
          : null,
      failRollback: true,
    });

    await expect(resetAccounts(failResetAndRollback.pool)).rejects.toThrow(
      /write lock timeout/,
    );
    expect(failResetAndRollback.releaseArgs).toEqual([true]);
  });

  it('still reports COMMITTED and destroys client if post-commit balance read fails', async () => {
    const script = ['BEGIN', 'TRANSFER(Alice, Bob, 50)', 'COMMIT'].join('\n');
    const evaluated = evaluateLedgerScript(script);
    if (evaluated.status !== 'ALLOWED') {
      throw new Error(`Expected ALLOWED script, got ${evaluated.status}`);
    }

    const fake = createFakePool({
      failOnSql: (sql) =>
        sql.startsWith('SELECT name, balance')
          ? new Error('socket closed after commit')
          : null,
    });

    const result = await executeGuardedPlan(
      fake.pool,
      translateStepsToSql(evaluated.steps),
    );
    expect(result.status).toBe('COMMITTED');
    if (result.status !== 'COMMITTED') {
      return;
    }
    expect(result.accounts).toEqual([]);
    expect(result.executedSql).toHaveLength(4);
    expect(
      result.executedSql.every((entry) => entry.status === 'EXECUTED'),
    ).toBe(true);
    expect(fake.releaseArgs).toEqual([true]);
  });

  it('does not log BEGIN twice if SET LOCAL statement_timeout fails and destroys client if post-rollback read fails', async () => {
    const script = ['BEGIN', 'TRANSFER(Alice, Bob, 50)', 'COMMIT'].join('\n');
    const evaluated = evaluateLedgerScript(script);
    if (evaluated.status !== 'ALLOWED') {
      throw new Error(`Expected ALLOWED script, got ${evaluated.status}`);
    }

    const timeoutFail = createFakePool({
      failOnSql: (sql) =>
        sql.startsWith('SET LOCAL statement_timeout')
          ? new Error('timeout parameter rejected')
          : null,
    });
    const timeoutResult = await executeGuardedPlan(
      timeoutFail.pool,
      translateStepsToSql(evaluated.steps),
    );
    expect(timeoutResult.status).toBe('DB_RUNTIME_ERROR');
    if (timeoutResult.status !== 'DB_RUNTIME_ERROR') {
      return;
    }
    expect(timeoutResult.rolledBack).toBe(true);
    expect(timeoutResult.executedSql).toEqual([
      { line: 1, label: 'BEGIN', sql: 'BEGIN', params: [], status: 'EXECUTED' },
    ]);

    const postRollbackReadFail = createFakePool({
      failOnSql: (sql) => {
        if (sql.includes('balance = balance - $1')) {
          return new Error('check violation');
        }
        if (sql.startsWith('SELECT name, balance')) {
          return new Error('socket closed after rollback');
        }
        return null;
      },
    });
    const readFailResult = await executeGuardedPlan(
      postRollbackReadFail.pool,
      translateStepsToSql(evaluated.steps),
    );
    expect(readFailResult.status).toBe('DB_RUNTIME_ERROR');
    if (readFailResult.status !== 'DB_RUNTIME_ERROR') {
      return;
    }
    expect(readFailResult.rolledBack).toBe(true);
    expect(readFailResult.accounts).toEqual([]);
    expect(postRollbackReadFail.releaseArgs).toEqual([true]);

    const resetPostCommitFail = createFakePool({
      failOnSql: (sql) =>
        sql.startsWith('SELECT name, balance')
          ? new Error('socket closed after reset commit')
          : null,
    });
    await expect(resetAccounts(resetPostCommitFail.pool)).rejects.toThrow(
      /socket closed after reset commit/,
    );
    expect(resetPostCommitFail.releaseArgs).toEqual([true]);
  });

  it('rolls back and fails cleanly when an UPDATE matches 0 rows and redacts connection URIs in DB errors', async () => {
    const script = ['BEGIN', 'TRANSFER(Alice, Bob, 50)', 'COMMIT'].join('\n');
    const evaluated = evaluateLedgerScript(script);
    if (evaluated.status !== 'ALLOWED') {
      throw new Error(`Expected ALLOWED script, got ${evaluated.status}`);
    }

    const missingRowFake = createFakePool({ updateRowCount: 0 });
    const missingRowResult = await executeGuardedPlan(
      missingRowFake.pool,
      translateStepsToSql(evaluated.steps),
    );
    expect(missingRowResult.status).toBe('DB_RUNTIME_ERROR');
    if (missingRowResult.status !== 'DB_RUNTIME_ERROR') {
      return;
    }
    expect(missingRowResult.rolledBack).toBe(true);
    expect(missingRowResult.message).toContain('Account row not found');
    expect(missingRowResult.executedSql.at(-1)?.label).toBe(
      'Debit Alice (-50)',
    );
    expect(missingRowResult.executedSql.at(-1)?.status).toBe('FAILED');
    expect(missingRowFake.queries.map((q) => q.sql)).toContain('ROLLBACK');

    const uriLeakFake = createFakePool({
      failOnSql: (sql) =>
        sql.includes('balance = balance - $1')
          ? new Error(
              'connection lost on postgresql://postgres:topsecret@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres',
            )
          : null,
    });
    const uriLeakResult = await executeGuardedPlan(
      uriLeakFake.pool,
      translateStepsToSql(evaluated.steps),
    );
    expect(uriLeakResult.status).toBe('DB_RUNTIME_ERROR');
    if (uriLeakResult.status !== 'DB_RUNTIME_ERROR') {
      return;
    }
    expect(uriLeakResult.message).not.toContain('topsecret');
    expect(uriLeakResult.message).toContain('postgresql://postgres:***@');
  });
});

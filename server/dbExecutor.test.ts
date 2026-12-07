import { describe, expect, it } from 'vitest';
import {
  executeGuardedPlan,
  getAccounts,
  resetAccounts,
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
    readonly rows?: readonly {
      readonly name: string;
      readonly balance: number;
    }[];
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
      if (sql.startsWith('SELECT name, balance')) {
        return { rows: options.rows ?? SEED_ROWS };
      }
      return { rows: [] };
    },
    async end() {
      return undefined;
    },
  };

  return { pool, queries, releaseArgs, getConnectCount: () => connectCount };
}

describe('dbExecutor', () => {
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

  it('applies SET LOCAL statement_timeout after every top-level BEGIN in sequential transactions', async () => {
    const script = [
      'BEGIN',
      'TRANSFER(Alice, Bob, 100)',
      'COMMIT',
      'BEGIN',
      'TRANSFER(Bob, Carol, 50)',
      'COMMIT',
    ].join('\n');

    const evaluated = evaluateLedgerScript(script);
    if (evaluated.status !== 'ALLOWED') {
      throw new Error(`Expected ALLOWED script, got ${evaluated.status}`);
    }

    const fake = createFakePool();
    const result = await executeGuardedPlan(
      fake.pool,
      translateStepsToSql(evaluated.steps),
    );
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
    expect(result.failedStatement?.label).toBe('Debit Alice (-5000)');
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

  it('reads and resets demo_accounts cleanly', async () => {
    const fake = createFakePool();
    const fetched = await getAccounts(fake.pool);
    expect(fetched).toEqual(SEED_ROWS);

    const reset = await resetAccounts(fake.pool);
    expect(reset).toEqual(SEED_ROWS);
    expect(fake.releaseArgs).toEqual([undefined]);
  });
});

/**
 * Single-session PostgreSQL executor for DPDA-validated SQL plans.
 * Invariants: executes all statements on one dedicated pg.PoolClient, applies
 * SET LOCAL statement_timeout after every top-level BEGIN, rolls back active
 * transactions on DB runtime errors, and always releases the client in finally.
 */
import { Pool } from 'pg';
import type { PoolConfig } from 'pg';
import { isAccountName } from './types.ts';
import type { AccountName, TranslatedSqlStatement } from './types.ts';

export type AccountRow = {
  readonly name: AccountName;
  readonly balance: number;
};

export type QueryResultLike = {
  readonly rows: readonly Record<string, unknown>[];
};

export type PoolClientLike = {
  query(sql: string, params?: readonly unknown[]): Promise<QueryResultLike>;
  release(err?: Error | boolean): void;
};

export type PoolLike = {
  connect(): Promise<PoolClientLike>;
  query(sql: string, params?: readonly unknown[]): Promise<QueryResultLike>;
  end(): Promise<void>;
};

export type ExecutedSqlLogEntry = {
  readonly line: number;
  readonly label: string;
  readonly sql: string;
  readonly params: readonly (string | number)[];
  readonly status: 'EXECUTED' | 'FAILED';
};

export type DbExecutionResult =
  | {
      readonly status: 'COMMITTED';
      readonly accounts: readonly AccountRow[];
      readonly executedSql: readonly ExecutedSqlLogEntry[];
    }
  | {
      readonly status: 'DB_RUNTIME_ERROR';
      readonly message: string;
      readonly pgCode: string | null;
      readonly failedStatement: TranslatedSqlStatement | null;
      readonly rolledBack: boolean;
      readonly accounts: readonly AccountRow[];
      readonly executedSql: readonly ExecutedSqlLogEntry[];
    };

export type DatabaseHealthResult =
  { readonly ok: true } | { readonly ok: false; readonly error: string };

const STATEMENT_TIMEOUT_SQL = "SET LOCAL statement_timeout = '5000ms'";
const HEALTH_CHECK_SQL = 'SELECT 1 FROM demo_accounts LIMIT 1';
const SELECT_ACCOUNTS_SQL =
  'SELECT name, balance FROM demo_accounts ORDER BY name';
const RESET_ACCOUNTS_SQL = `INSERT INTO demo_accounts (name, balance)
VALUES ('Alice', 1000), ('Bob', 500), ('Carol', 250)
ON CONFLICT (name) DO UPDATE
SET balance = EXCLUDED.balance`;

export function shouldUseSsl(databaseUrl: string): boolean {
  if (/sslmode=disable/i.test(databaseUrl)) {
    return false;
  }
  try {
    const host = new URL(databaseUrl).hostname.toLowerCase();
    return host !== 'localhost' && host !== '127.0.0.1' && host !== '[::1]';
  } catch {
    return !/(localhost|127\.0\.0\.1)/i.test(databaseUrl);
  }
}

export function resolvePoolConfig(databaseUrl: string): PoolConfig {
  try {
    const parsed = new URL(databaseUrl);
    if (
      parsed.hostname.toLowerCase().endsWith('pooler.supabase.com') &&
      parsed.port === '6543'
    ) {
      throw new Error(
        'Supabase Transaction Pooler (port 6543) does not support multi-statement BEGIN/SAVEPOINT transactions. Use the Session Pooler URI on port 5432.',
      );
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('6543')) {
      throw error;
    }
  }

  return {
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    query_timeout: 5_000,
    ssl: shouldUseSsl(databaseUrl) ? { rejectUnauthorized: false } : undefined,
  };
}

function parseAccountRows(
  rows: readonly Record<string, unknown>[],
): readonly AccountRow[] {
  const accounts: AccountRow[] = [];
  for (const row of rows) {
    const rawName = row['name'];
    const rawBalance = row['balance'];
    if (typeof rawName !== 'string' || !isAccountName(rawName)) {
      continue;
    }
    const balance =
      typeof rawBalance === 'number' ? rawBalance : Number(rawBalance);
    if (!Number.isFinite(balance)) {
      continue;
    }
    accounts.push({ name: rawName, balance });
  }
  return accounts;
}

function extractPgCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) {
    return null;
  }
  const code = (error as { readonly code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

function extractErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createPgPool(databaseUrl: string): PoolLike {
  const pool = new Pool(resolvePoolConfig(databaseUrl));
  // Prevent unhandled EventEmitter crashes when a remote pooler closes an idle socket.
  pool.on('error', (error: Error) => {
    console.error('PostgreSQL pool idle client error:', error.message);
  });

  return {
    connect: () => pool.connect(),
    query: (sql: string, params?: readonly unknown[]) =>
      pool.query(sql, params ? [...params] : undefined),
    end: () => pool.end(),
  };
}

export async function checkDatabaseHealth(
  pool: PoolLike,
): Promise<DatabaseHealthResult> {
  try {
    await pool.query(HEALTH_CHECK_SQL);
    return { ok: true };
  } catch (error) {
    console.error('Database health check failed:', extractErrorMessage(error));
    return {
      ok: false,
      error: 'Database unreachable or demo_accounts table is missing.',
    };
  }
}

export async function getAccounts(
  pool: PoolLike,
): Promise<readonly AccountRow[]> {
  const result = await pool.query(SELECT_ACCOUNTS_SQL);
  return parseAccountRows(result.rows);
}

export async function resetAccounts(
  pool: PoolLike,
): Promise<readonly AccountRow[]> {
  const client = await pool.connect();
  let inTransaction = false;
  let destroyOnRelease = false;

  try {
    await client.query('BEGIN');
    inTransaction = true;
    await client.query(STATEMENT_TIMEOUT_SQL);
    await client.query(RESET_ACCOUNTS_SQL);
    await client.query('COMMIT');
    inTransaction = false;
    const result = await client.query(SELECT_ACCOUNTS_SQL);
    return parseAccountRows(result.rows);
  } catch (error) {
    if (inTransaction) {
      try {
        await client.query('ROLLBACK');
      } catch {
        destroyOnRelease = true;
      }
    } else {
      destroyOnRelease = true;
    }
    throw error;
  } finally {
    client.release(destroyOnRelease ? true : undefined);
  }
}

export async function executeGuardedPlan(
  pool: PoolLike,
  statements: readonly TranslatedSqlStatement[],
): Promise<DbExecutionResult> {
  if (statements.length === 0) {
    const accounts = await getAccounts(pool);
    return {
      status: 'COMMITTED',
      accounts,
      executedSql: [],
    };
  }

  const client = await pool.connect();
  const executedSql: ExecutedSqlLogEntry[] = [];
  let inTransaction = false;
  let destroyOnRelease = false;
  let currentStatement: TranslatedSqlStatement | null = null;

  try {
    for (const statement of statements) {
      currentStatement = statement;
      await client.query(
        statement.sql,
        statement.params.length > 0 ? [...statement.params] : undefined,
      );
      executedSql.push({
        line: statement.line,
        label: statement.label,
        sql: statement.sql,
        params: statement.params,
        status: 'EXECUTED',
      });

      if (statement.sql === 'BEGIN') {
        inTransaction = true;
        // Clear currentStatement so a SET LOCAL timeout failure never logs BEGIN twice.
        currentStatement = null;
        // Apply timeout after every top-level BEGIN because SET LOCAL resets at COMMIT.
        await client.query(STATEMENT_TIMEOUT_SQL);
      } else if (statement.sql === 'COMMIT') {
        inTransaction = false;
      }
    }

    currentStatement = null;

    let accounts: readonly AccountRow[] = [];
    try {
      const result = await client.query(SELECT_ACCOUNTS_SQL);
      accounts = parseAccountRows(result.rows);
    } catch {
      destroyOnRelease = true;
    }

    return {
      status: 'COMMITTED',
      accounts,
      executedSql,
    };
  } catch (error) {
    if (currentStatement !== null) {
      executedSql.push({
        line: currentStatement.line,
        label: currentStatement.label,
        sql: currentStatement.sql,
        params: currentStatement.params,
        status: 'FAILED',
      });
    }

    let rolledBack = false;
    if (inTransaction) {
      try {
        await client.query('ROLLBACK');
        rolledBack = true;
        inTransaction = false;
      } catch {
        destroyOnRelease = true;
      }
    }

    let accounts: readonly AccountRow[] = [];
    if (!destroyOnRelease) {
      try {
        const result = await client.query(SELECT_ACCOUNTS_SQL);
        accounts = parseAccountRows(result.rows);
      } catch {
        destroyOnRelease = true;
        accounts = [];
      }
    }

    return {
      status: 'DB_RUNTIME_ERROR',
      message: extractErrorMessage(error),
      pgCode: extractPgCode(error),
      failedStatement: currentStatement,
      rolledBack,
      accounts,
      executedSql,
    };
  } finally {
    client.release(destroyOnRelease ? true : undefined);
  }
}

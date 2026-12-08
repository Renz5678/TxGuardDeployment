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
  readonly rowCount?: number | null;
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

const PG_URI_SECRET_PATTERN = /(postgres(?:ql)?:\/\/[^:\s/@]+:)[^\s]+@/gi;

export function redactDatabaseCredentials(text: string): string {
  return text.replace(PG_URI_SECRET_PATTERN, '$1***@');
}

export function shouldUseSsl(databaseUrl: string): boolean {
  try {
    const parsed = new URL(databaseUrl);
    if (parsed.searchParams.get('sslmode')?.toLowerCase() === 'disable') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return host !== 'localhost' && host !== '127.0.0.1' && host !== '[::1]';
  } catch {
    return !/[?&]sslmode=disable(?:&|$)/i.test(databaseUrl);
  }
}

export function resolvePoolConfig(databaseUrl: string): PoolConfig {
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error(
      'Invalid DATABASE_URL format. Check the URI syntax and URL-encode special password characters (such as @, /, #, ?).',
    );
  }

  if (
    parsed.hostname.toLowerCase().endsWith('pooler.supabase.com') &&
    parsed.port === '6543'
  ) {
    throw new Error(
      'Supabase Transaction Pooler (port 6543) does not support multi-statement BEGIN/SAVEPOINT transactions. Use the Session Pooler URI on port 5432.',
    );
  }

  let connectionString = databaseUrl;
  let strictSslMode = false;
  const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
  if (sslMode === 'verify-full' || sslMode === 'verify-ca') {
    strictSslMode = true;
  } else if (
    sslMode === 'require' &&
    !parsed.searchParams.has('uselibpqcompat')
  ) {
    // Prevent pg v8 from treating sslmode=require as verify-full and clobbering ssl options.
    parsed.searchParams.set('uselibpqcompat', 'true');
    connectionString = parsed.toString();
  }

  // shortcut: Supabase Session Pooler uses a custom CA not in Node defaults; use sslmode=verify-full + NODE_EXTRA_CA_CERTS on untrusted networks.
  return {
    connectionString,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    query_timeout: 5_000,
    ssl:
      !strictSslMode && shouldUseSsl(connectionString)
        ? { rejectUnauthorized: false }
        : undefined,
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
  const raw = error instanceof Error ? error.message : String(error);
  return redactDatabaseCredentials(raw);
}

export function createPgPool(databaseUrl: string): PoolLike {
  const poolConfig = resolvePoolConfig(databaseUrl);
  if (
    typeof poolConfig.ssl === 'object' &&
    poolConfig.ssl !== null &&
    poolConfig.ssl.rejectUnauthorized === false
  ) {
    console.warn(
      'PostgreSQL TLS certificate verification is relaxed (rejectUnauthorized: false). On untrusted networks, set sslmode=verify-full with NODE_EXTRA_CA_CERTS.',
    );
  }
  const pool = new Pool(poolConfig);
  // Prevent unhandled EventEmitter crashes when a remote pooler closes an idle socket.
  pool.on('error', (error: Error) => {
    console.error(
      'PostgreSQL pool idle client error:',
      redactDatabaseCredentials(error.message),
    );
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
      const queryResult = await client.query(
        statement.sql,
        statement.params.length > 0 ? [...statement.params] : undefined,
      );
      if (
        statement.sql.startsWith('UPDATE demo_accounts') &&
        queryResult.rowCount === 0
      ) {
        throw new Error(
          `Account row not found for ${statement.label}. Run supabase/schema.sql or Reset Demo Accounts.`,
        );
      }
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
      rolledBack,
      accounts,
      executedSql,
    };
  } finally {
    client.release(destroyOnRelease ? true : undefined);
  }
}

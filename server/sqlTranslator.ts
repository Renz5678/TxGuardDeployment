/**
 * Deterministic SQL translator for DPDA-validated ledger steps.
 * Invariants: nested BEGIN/COMMIT map to synthetic __tx_scope_<depth> savepoints,
 * TRANSFER emits parameterized $1/$2 queries only, and final transaction depth must equal 0.
 */
import { isSavepointId } from '../src/engine/index.ts';
import type { Operation } from '../src/engine/index.ts';
import { isAccountName } from './types.ts';
import type { LedgerStep, TranslatedSqlStatement } from './types.ts';

function assertUnreachable(value: never): never {
  throw new Error(`Unexpected step variant: ${String(value)}`);
}

function translateControlOperation(
  operation: Operation,
  line: number,
  depth: number,
): {
  readonly nextDepth: number;
  readonly statement: TranslatedSqlStatement;
} {
  switch (operation.kind) {
    case 'BEGIN': {
      const nextDepth = depth + 1;
      if (depth === 0) {
        return {
          nextDepth,
          statement: {
            line,
            label: 'BEGIN',
            sql: 'BEGIN',
            params: [],
          },
        };
      }
      return {
        nextDepth,
        statement: {
          line,
          label: `Nested BEGIN (depth ${nextDepth})`,
          sql: `SAVEPOINT __tx_scope_${nextDepth}`,
          params: [],
        },
      };
    }

    case 'COMMIT': {
      if (depth < 1) {
        throw new Error(
          `Line ${line}: Cannot translate COMMIT at transaction depth 0.`,
        );
      }
      if (depth >= 2) {
        return {
          nextDepth: depth - 1,
          statement: {
            line,
            label: `Nested COMMIT (depth ${depth})`,
            sql: `RELEASE SAVEPOINT __tx_scope_${depth}`,
            params: [],
          },
        };
      }
      return {
        nextDepth: 0,
        statement: {
          line,
          label: 'COMMIT',
          sql: 'COMMIT',
          params: [],
        },
      };
    }

    case 'SAVE': {
      if (depth < 1 || !isSavepointId(operation.id)) {
        throw new Error(
          `Line ${line}: Invalid SAVE(${operation.id}) at transaction depth ${depth}.`,
        );
      }
      return {
        nextDepth: depth,
        statement: {
          line,
          label: `SAVE(${operation.id})`,
          sql: `SAVEPOINT sp_${operation.id}`,
          params: [],
        },
      };
    }

    case 'ROLLBACK': {
      if (depth < 1 || !isSavepointId(operation.id)) {
        throw new Error(
          `Line ${line}: Invalid ROLLBACK(${operation.id}) at transaction depth ${depth}.`,
        );
      }
      return {
        nextDepth: depth,
        statement: {
          line,
          label: `ROLLBACK(${operation.id})`,
          sql: `ROLLBACK TO SAVEPOINT sp_${operation.id}`,
          params: [],
        },
      };
    }

    case 'RELEASE': {
      if (depth < 1 || !isSavepointId(operation.id)) {
        throw new Error(
          `Line ${line}: Invalid RELEASE(${operation.id}) at transaction depth ${depth}.`,
        );
      }
      return {
        nextDepth: depth,
        statement: {
          line,
          label: `RELEASE(${operation.id})`,
          sql: `RELEASE SAVEPOINT sp_${operation.id}`,
          params: [],
        },
      };
    }

    default:
      return assertUnreachable(operation);
  }
}

export function translateStepsToSql(
  steps: readonly LedgerStep[],
): readonly TranslatedSqlStatement[] {
  const statements: TranslatedSqlStatement[] = [];
  let depth = 0;

  for (const step of steps) {
    if (step.kind === 'CONTROL') {
      const translated = translateControlOperation(
        step.operation,
        step.line,
        depth,
      );
      depth = translated.nextDepth;
      statements.push(translated.statement);
      continue;
    }

    if (step.kind === 'ACTION') {
      if (depth < 1) {
        throw new Error(
          `Line ${step.line}: Cannot translate TRANSFER outside an active transaction.`,
        );
      }

      const { from, to, amount } = step.action;
      if (!isAccountName(from) || !isAccountName(to)) {
        throw new Error(`Line ${step.line}: Disallowed account in TRANSFER.`);
      }

      statements.push(
        {
          line: step.line,
          label: `Debit ${from} (-${amount})`,
          sql: 'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
          params: [amount, from],
        },
        {
          line: step.line,
          label: `Credit ${to} (+${amount})`,
          sql: 'UPDATE demo_accounts SET balance = balance + $1 WHERE name = $2',
          params: [amount, to],
        },
      );
      continue;
    }

    assertUnreachable(step);
  }

  if (depth !== 0) {
    throw new Error(
      `Translated plan ended with unclosed transaction depth ${depth}.`,
    );
  }

  return statements;
}

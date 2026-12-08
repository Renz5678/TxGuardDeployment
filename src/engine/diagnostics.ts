import { SAVEPOINT_IDS } from './config.ts';
import type { DiagnosticContext, FormatDiagnosticFn } from './types.ts';

// Keep allowed IDs derived from config.ts so diagnostics match active ID config.
const ALLOWED_IDS_TEXT = SAVEPOINT_IDS.join(', ');

export const formatDiagnostic: FormatDiagnosticFn = (
  context: DiagnosticContext,
) => {
  switch (context.code) {
    case 'INVALID_STATEMENT_NOTATION':
      return {
        code: context.code,
        line: context.line,
        origin: 'Input notation',
        message: `Line ${context.line}: Use BEGIN, COMMIT, or ACTION(id) notation (for example: SAVE(a), ROLLBACK(a), RELEASE(a)).`,
      };
    case 'UNSUPPORTED_SAVEPOINT_ID':
      return {
        code: context.code,
        line: context.line,
        origin: 'Input notation',
        message: context.targetId
          ? `Line ${context.line}: Unsupported identifier "${context.targetId}". Use one of the configured ID values: ${ALLOWED_IDS_TEXT}.`
          : `Line ${context.line}: Identifier must be one of the configured ID values: ${ALLOWED_IDS_TEXT}.`,
      };
    case 'NO_ACTIVE_TRANSACTION_FOR_SAVE': {
      const op = context.targetId ? `SAVE(${context.targetId})` : 'SAVE(x)';
      return {
        code: context.code,
        line: context.line,
        origin: context.rule,
        message: `Line ${context.line} (${context.rule}): ${op} requires an open transaction scope.`,
      };
    }
    case 'OPEN_SAVEPOINT_BLOCKS_COMMIT':
      return {
        code: context.code,
        line: context.line,
        origin: context.rule,
        message: `Line ${context.line} (${context.rule}): Release savepoints in the current scope before committing.`,
      };
    case 'NO_ACTIVE_TRANSACTION_FOR_COMMIT':
      return {
        code: context.code,
        line: context.line,
        origin: context.rule,
        message: `Line ${context.line} (${context.rule}): COMMIT has no open transaction boundary.`,
      };
    case 'ROLLBACK_TARGET_NOT_IN_SCOPE': {
      const target = context.targetId
        ? `S(${context.targetId})`
        : 'target savepoint';
      return {
        code: context.code,
        line: context.line,
        origin: context.rule,
        message: `Line ${context.line} (${context.rule}): Rollback ${target} was not found before the current boundary.`,
      };
    }
    case 'RELEASE_TARGET_NOT_IN_SCOPE': {
      const target = context.targetId
        ? `S(${context.targetId})`
        : 'target savepoint';
      return {
        code: context.code,
        line: context.line,
        origin: context.rule,
        message: `Line ${context.line} (${context.rule}): Release ${target} was not found before the current boundary.`,
      };
    }
    default: {
      const exhaustive: never = context;
      return exhaustive;
    }
  }
};

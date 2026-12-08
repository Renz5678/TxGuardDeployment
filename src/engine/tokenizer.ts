import { isSavepointId } from './config.ts';
import { formatDiagnostic } from './diagnostics.ts';
import type {
  NamedOperationKind,
  Operation,
  ParseDiagnostic,
  TokenizeFn,
} from './types.ts';

// Source §4.1 allows only ASCII space and horizontal tab as line padding.
const HORIZONTAL_EDGE_SPACE = /^[ \t]+|[ \t]+$/g;
const NAMED_COMMAND_PATTERN = /^(SAVE|ROLLBACK|RELEASE)\(([A-Za-z0-9_]+)\)$/;

const NAMED_KINDS = new Map<string, NamedOperationKind>([
  ['SAVE', 'SAVE'],
  ['ROLLBACK', 'ROLLBACK'],
  ['RELEASE', 'RELEASE'],
]);

export const tokenize: TokenizeFn = (source: string) => {
  const lines = source.split(/\r?\n/);
  const operations: Operation[] = [];
  const diagnostics: ParseDiagnostic[] = [];

  for (const [lineIndex, rawLine] of lines.entries()) {
    const trimmed = rawLine.replace(HORIZONTAL_EDGE_SPACE, '');
    if (trimmed.length === 0) {
      continue;
    }

    const line = lineIndex + 1;

    if (trimmed === 'BEGIN' || trimmed === 'COMMIT') {
      operations.push({
        kind: trimmed,
        line,
        index: operations.length,
        raw: rawLine,
      });
      continue;
    }

    const match = NAMED_COMMAND_PATTERN.exec(trimmed);
    const namedKind = match?.[1] ? NAMED_KINDS.get(match[1]) : undefined;
    const candidateId = match?.[2];

    if (namedKind !== undefined && candidateId !== undefined) {
      if (isSavepointId(candidateId)) {
        operations.push({
          kind: namedKind,
          id: candidateId,
          line,
          index: operations.length,
          raw: rawLine,
        });
      } else {
        const formatted = formatDiagnostic({
          code: 'UNSUPPORTED_SAVEPOINT_ID',
          line,
          raw: rawLine,
          targetId: candidateId,
        });
        diagnostics.push({
          line,
          raw: rawLine,
          code: 'UNSUPPORTED_SAVEPOINT_ID',
          message: formatted.message,
        });
      }
      continue;
    }

    const formatted = formatDiagnostic({
      code: 'INVALID_STATEMENT_NOTATION',
      line,
      raw: rawLine,
    });
    diagnostics.push({
      line,
      raw: rawLine,
      code: 'INVALID_STATEMENT_NOTATION',
      message: formatted.message,
    });
  }

  // Whole-source invariant: never emit partial operations when any line fails.
  const [firstDiagnostic, ...restDiagnostics] = diagnostics;
  if (firstDiagnostic !== undefined) {
    return {
      ok: false,
      diagnostics: [firstDiagnostic, ...restDiagnostics],
    };
  }

  return {
    ok: true,
    operations,
  };
};

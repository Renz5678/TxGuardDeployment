/**
 * Mixed ledger script parser and pre-execution DPDA gate.
 * Invariants: control lines use src/engine tokenize() + validate() with
 * preserved physical line numbers, and every TRANSFER must run inside an active transaction.
 */
import {
  MAX_OPERATIONS_LIMIT,
  tokenize,
  validate,
} from '../src/engine/index.ts';
import type { Operation } from '../src/engine/index.ts';
import { ACCOUNT_NAMES, isAccountName } from './types.ts';
import type {
  ActionLedgerStep,
  GuardEvaluationResult,
  LedgerStep,
  ScriptDiagnostic,
} from './types.ts';

// Match src/engine/tokenizer.ts horizontal edge padding rules (source §4.1).
const HORIZONTAL_EDGE_SPACE = /^[ \t]+|[ \t]+$/g;
const TRANSFER_PATTERN =
  /^TRANSFER\([ \t]*([A-Za-z]+)[ \t]*,[ \t]*([A-Za-z]+)[ \t]*,[ \t]*([0-9]+)[ \t]*\)$/;
const MAX_TRANSFER_AMOUNT = 1_000_000;

function parseTransferLine(
  trimmed: string,
  line: number,
  raw: string,
):
  | { readonly ok: true; readonly step: ActionLedgerStep }
  | { readonly ok: false; readonly diagnostic: ScriptDiagnostic } {
  const match = TRANSFER_PATTERN.exec(trimmed);
  if (match === null) {
    return {
      ok: false,
      diagnostic: {
        line,
        raw,
        code: 'INVALID_LEDGER_ACTION',
        message: `Line ${line}: Use TRANSFER(from, to, amount) with accounts ${ACCOUNT_NAMES.join(', ')} and a positive integer amount.`,
      },
    };
  }

  const fromRaw = match[1] ?? '';
  const toRaw = match[2] ?? '';
  const amountRaw = match[3] ?? '';

  if (!isAccountName(fromRaw) || !isAccountName(toRaw)) {
    return {
      ok: false,
      diagnostic: {
        line,
        raw,
        code: 'INVALID_LEDGER_ACTION',
        message: `Line ${line}: Unknown account in TRANSFER. Allowed accounts are ${ACCOUNT_NAMES.join(', ')}.`,
      },
    };
  }

  if (fromRaw === toRaw) {
    return {
      ok: false,
      diagnostic: {
        line,
        raw,
        code: 'INVALID_LEDGER_ACTION',
        message: `Line ${line}: TRANSFER source and destination accounts must be different.`,
      },
    };
  }

  const amount = Number.parseInt(amountRaw, 10);
  if (
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > MAX_TRANSFER_AMOUNT
  ) {
    return {
      ok: false,
      diagnostic: {
        line,
        raw,
        code: 'INVALID_LEDGER_ACTION',
        message: `Line ${line}: TRANSFER amount must be an integer between 1 and ${MAX_TRANSFER_AMOUNT.toLocaleString('en-US')}.`,
      },
    };
  }

  return {
    ok: true,
    step: {
      kind: 'ACTION',
      line,
      raw,
      action: {
        kind: 'TRANSFER',
        from: fromRaw,
        to: toRaw,
        amount,
      },
    },
  };
}

function mergeOrderedSteps(
  operations: readonly Operation[],
  actions: readonly ActionLedgerStep[],
): readonly LedgerStep[] {
  const steps: LedgerStep[] = [];
  let opIndex = 0;
  let actionIndex = 0;

  while (opIndex < operations.length || actionIndex < actions.length) {
    const nextOp = operations[opIndex];
    const nextAction = actions[actionIndex];

    if (
      nextOp !== undefined &&
      (nextAction === undefined || nextOp.line < nextAction.line)
    ) {
      steps.push({
        kind: 'CONTROL',
        line: nextOp.line,
        raw: nextOp.raw,
        operation: nextOp,
      });
      opIndex += 1;
    } else if (nextAction !== undefined) {
      steps.push(nextAction);
      actionIndex += 1;
    }
  }

  return steps;
}

function findLedgerScopeDiagnostics(
  steps: readonly LedgerStep[],
): readonly ScriptDiagnostic[] {
  const diagnostics: ScriptDiagnostic[] = [];
  let depth = 0;
  let completedTopLevelTx = false;

  for (const step of steps) {
    if (step.kind === 'CONTROL') {
      if (step.operation.kind === 'BEGIN') {
        if (depth === 0 && completedTopLevelTx) {
          diagnostics.push({
            line: step.line,
            raw: step.raw,
            code: 'INVALID_LEDGER_ACTION',
            message: `Line ${step.line}: Live Ledger executes one top-level BEGIN ... COMMIT transaction per run.`,
          });
        }
        depth += 1;
      } else if (step.operation.kind === 'COMMIT') {
        depth = Math.max(0, depth - 1);
        if (depth === 0) {
          completedTopLevelTx = true;
        }
      }
      continue;
    }

    if (depth < 1) {
      diagnostics.push({
        line: step.line,
        raw: step.raw,
        code: 'INVALID_LEDGER_ACTION',
        message: `Line ${step.line}: TRANSFER must run inside an active BEGIN ... COMMIT transaction.`,
      });
    }
  }

  return diagnostics;
}

function isLedgerActionLine(trimmed: string): boolean {
  return trimmed.startsWith('TRANSFER');
}

export function extractControlSource(source: string): string {
  const rawLines = source.split(/\r?\n/);
  const controlLines: string[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.replace(HORIZONTAL_EDGE_SPACE, '');
    if (trimmed.length === 0 || isLedgerActionLine(trimmed)) {
      continue;
    }
    controlLines.push(trimmed);
  }

  return controlLines.join('\n');
}

export function evaluateLedgerScript(source: string): GuardEvaluationResult {
  const rawLines = source.split(/\r?\n/);
  const alignedControlLines: string[] = [];
  const compactControlLines: string[] = [];
  const actionSteps: ActionLedgerStep[] = [];
  const actionDiagnostics: ScriptDiagnostic[] = [];

  for (const [lineIndex, rawLine] of rawLines.entries()) {
    const trimmed = rawLine.replace(HORIZONTAL_EDGE_SPACE, '');
    const line = lineIndex + 1;

    if (trimmed.length === 0) {
      alignedControlLines.push('');
      continue;
    }

    if (isLedgerActionLine(trimmed)) {
      const parsedAction = parseTransferLine(trimmed, line, rawLine);
      if (parsedAction.ok) {
        actionSteps.push(parsedAction.step);
      } else {
        actionDiagnostics.push(parsedAction.diagnostic);
      }
      // Keep blank placeholder so src/engine tokenize() preserves physical line numbers.
      alignedControlLines.push('');
      continue;
    }

    alignedControlLines.push(rawLine);
    compactControlLines.push(trimmed);
  }

  const controlSource = compactControlLines.join('\n');
  const parsedControl = tokenize(alignedControlLines.join('\n'));

  if (!parsedControl.ok) {
    const [firstParsed, ...restParsed] = parsedControl.diagnostics;
    const combinedDiagnostics: [ScriptDiagnostic, ...ScriptDiagnostic[]] = [
      firstParsed,
      ...restParsed,
      ...actionDiagnostics,
    ];
    combinedDiagnostics.sort((a, b) => a.line - b.line);
    return {
      status: 'BLOCKED',
      reason: 'INPUT_ERROR',
      controlSource,
      diagnostics: combinedDiagnostics,
      message: combinedDiagnostics[0].message,
    };
  }

  const [firstActionDiagnostic, ...restActionDiagnostics] = actionDiagnostics;
  if (firstActionDiagnostic !== undefined) {
    return {
      status: 'BLOCKED',
      reason: 'INPUT_ERROR',
      controlSource,
      diagnostics: [firstActionDiagnostic, ...restActionDiagnostics],
      message: firstActionDiagnostic.message,
    };
  }

  const totalSteps = parsedControl.operations.length + actionSteps.length;
  if (totalSteps === 0) {
    const emptyDiagnostic: ScriptDiagnostic = {
      line: 1,
      raw: '',
      code: 'EMPTY_SCRIPT',
      message: 'Script is empty. Add at least one transaction command.',
    };
    return {
      status: 'BLOCKED',
      reason: 'INPUT_ERROR',
      controlSource,
      diagnostics: [emptyDiagnostic],
      message: emptyDiagnostic.message,
    };
  }
  if (totalSteps > MAX_OPERATIONS_LIMIT) {
    return {
      status: 'BLOCKED',
      reason: 'APPLICATION_LIMIT',
      controlSource,
      operationCount: totalSteps,
      limit: MAX_OPERATIONS_LIMIT,
      message: `Script has ${totalSteps.toLocaleString('en-US')} operations, exceeding the ${MAX_OPERATIONS_LIMIT.toLocaleString('en-US')}-operation application limit.`,
    };
  }

  const validation = validate(parsedControl.operations);
  if (validation.status === 'REJECTED') {
    return {
      status: 'BLOCKED',
      reason: 'REJECTED',
      controlSource,
      validation,
      message: `DPDA rejected script at line ${validation.rejection.line} (${validation.rejection.rule}: ${validation.rejection.code}).`,
    };
  }

  if (validation.closure === 'OPEN_SCOPES') {
    return {
      status: 'BLOCKED',
      reason: 'OPEN_SCOPES',
      controlSource,
      validation,
      message:
        'Script ended in ACCEPTED OPEN_SCOPES. Close all transactions before executing SQL.',
    };
  }

  const steps = mergeOrderedSteps(parsedControl.operations, actionSteps);
  const scopeDiagnostics = findLedgerScopeDiagnostics(steps);
  const [firstScopeDiagnostic, ...restScopeDiagnostics] = scopeDiagnostics;
  if (firstScopeDiagnostic !== undefined) {
    return {
      status: 'BLOCKED',
      reason: 'INPUT_ERROR',
      controlSource,
      diagnostics: [firstScopeDiagnostic, ...restScopeDiagnostics],
      message: firstScopeDiagnostic.message,
    };
  }

  return {
    status: 'ALLOWED',
    controlSource,
    steps,
    validation,
  };
}

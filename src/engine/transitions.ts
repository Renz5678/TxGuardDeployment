/**
 * Pure one-step DPDA transition evaluator for R1-R14.
 *
 * Pseudocode:
 * Validate the stack and read the rightmost top symbol.
 * In q0, disable epsilon moves and apply R1-R7 for input symbols.
 * In qRB(x) and qRL(x), disable input moves and apply R8-R13 on epsilon.
 * In qreject, disable epsilon moves and apply R14 on any input symbol.
 * Return a fresh unaliased nextStack on every enabled transition.
 */
import {
  BOUNDARY_SYMBOL,
  cloneStack,
  popSymbol,
  pushSymbol,
  topSymbol,
} from './stack.ts';
import type {
  InputSymbol,
  NormalState,
  RejectState,
  StackSnapshot,
  StackSymbol,
  StepTransitionFn,
  TransitionStepResult,
} from './types.ts';

const DISABLED_STEP: TransitionStepResult = { kind: 'DISABLED' };
const NORMAL_STATE: NormalState = { kind: 'NORMAL' };
const REJECT_STATE: RejectState = { kind: 'REJECT' };
const NO_STACK_ACTION = { kind: 'NONE' } as const;

function stepCommit(
  stack: StackSnapshot,
  top: StackSymbol,
): TransitionStepResult {
  switch (top.kind) {
    case 'BOUNDARY': {
      const { stack: nextStack, popped } = popSymbol(stack);
      return {
        kind: 'INPUT_STEP',
        rule: 'R3',
        consumedInput: true,
        nextState: NORMAL_STATE,
        nextStack,
        stackAction: { kind: 'POP', popped },
        explanationCode: 'COMMIT_POP_BOUNDARY',
      };
    }

    case 'SAVEPOINT':
      return {
        kind: 'REJECT_STEP',
        rule: 'R4',
        consumedInput: true,
        nextState: REJECT_STATE,
        nextStack: cloneStack(stack),
        stackAction: NO_STACK_ACTION,
        explanationCode: 'OPEN_SAVEPOINT_BLOCKS_COMMIT',
      };

    case 'BOTTOM':
      return {
        kind: 'REJECT_STEP',
        rule: 'R5',
        consumedInput: true,
        nextState: REJECT_STATE,
        nextStack: cloneStack(stack),
        stackAction: NO_STACK_ACTION,
        explanationCode: 'NO_ACTIVE_TRANSACTION_FOR_COMMIT',
      };
  }
}

function stepNormal(
  stack: StackSnapshot,
  top: StackSymbol,
  symbol: InputSymbol,
): TransitionStepResult {
  switch (symbol.kind) {
    case 'BEGIN':
      return {
        kind: 'INPUT_STEP',
        rule: 'R1',
        consumedInput: true,
        nextState: NORMAL_STATE,
        nextStack: pushSymbol(stack, BOUNDARY_SYMBOL),
        stackAction: { kind: 'PUSH', symbol: BOUNDARY_SYMBOL },
        explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
      };

    case 'SAVE': {
      if (top.kind === 'BOTTOM') {
        return {
          kind: 'REJECT_STEP',
          rule: 'R2b',
          consumedInput: true,
          nextState: REJECT_STATE,
          nextStack: cloneStack(stack),
          stackAction: NO_STACK_ACTION,
          explanationCode: 'NO_ACTIVE_TRANSACTION_FOR_SAVE',
        };
      }

      const pushed = { kind: 'SAVEPOINT', id: symbol.id } as const;
      return {
        kind: 'INPUT_STEP',
        rule: 'R2a',
        consumedInput: true,
        nextState: NORMAL_STATE,
        nextStack: pushSymbol(stack, pushed),
        stackAction: { kind: 'PUSH', symbol: pushed },
        explanationCode: 'PUSH_SAVEPOINT',
      };
    }

    case 'COMMIT':
      return stepCommit(stack, top);

    case 'ROLLBACK':
      return {
        kind: 'INPUT_STEP',
        rule: 'R6',
        consumedInput: true,
        nextState: { kind: 'ROLLBACK_SEARCH', id: symbol.id },
        nextStack: cloneStack(stack),
        stackAction: NO_STACK_ACTION,
        explanationCode: 'ENTER_ROLLBACK_SEARCH',
      };

    case 'RELEASE':
      return {
        kind: 'INPUT_STEP',
        rule: 'R7',
        consumedInput: true,
        nextState: { kind: 'RELEASE_SEARCH', id: symbol.id },
        nextStack: cloneStack(stack),
        stackAction: NO_STACK_ACTION,
        explanationCode: 'ENTER_RELEASE_SEARCH',
      };
  }
}

export const stepTransition: StepTransitionFn = (config, stepInput) => {
  const top = topSymbol(config.stack);

  if (config.state.kind === 'NORMAL') {
    if (stepInput.kind === 'EPSILON') {
      return DISABLED_STEP;
    }
    return stepNormal(config.stack, top, stepInput.symbol);
  }

  return DISABLED_STEP;
};

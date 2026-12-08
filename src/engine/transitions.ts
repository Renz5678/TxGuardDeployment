/**
 * Pure one-step DPDA transition evaluator for R1-R14 (source §3.2).
 * Invariants: q0 and qreject consume input only, search states take epsilon
 * only and never cross B or Z0, and every enabled step returns an unaliased stack.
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
  ReleaseSearchState,
  RollbackSearchState,
  StackSnapshot,
  StackSymbol,
  StepTransitionFn,
  TransitionStepResult,
} from './types.ts';

const DISABLED_STEP: TransitionStepResult = Object.freeze({ kind: 'DISABLED' });
const NORMAL_STATE: NormalState = Object.freeze({ kind: 'NORMAL' });
const REJECT_STATE: RejectState = Object.freeze({ kind: 'REJECT' });
const NO_STACK_ACTION = Object.freeze({ kind: 'NONE' } as const);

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

function stepRollbackSearch(
  state: RollbackSearchState,
  stack: StackSnapshot,
  top: StackSymbol,
): TransitionStepResult {
  // Search stops at transaction boundary B or bottom marker Z0 without popping.
  if (top.kind !== 'SAVEPOINT') {
    return {
      kind: 'REJECT_STEP',
      rule: 'R12',
      consumedInput: false,
      nextState: REJECT_STATE,
      nextStack: cloneStack(stack),
      stackAction: NO_STACK_ACTION,
      explanationCode: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
    };
  }

  if (top.id === state.id) {
    return {
      kind: 'EPSILON_STEP',
      rule: 'R8',
      consumedInput: false,
      nextState: NORMAL_STATE,
      nextStack: cloneStack(stack),
      stackAction: NO_STACK_ACTION,
      explanationCode: 'ROLLBACK_RETAIN_TARGET',
    };
  }

  const { stack: nextStack } = popSymbol(stack);
  return {
    kind: 'EPSILON_STEP',
    rule: 'R9',
    consumedInput: false,
    nextState: { kind: 'ROLLBACK_SEARCH', id: state.id },
    nextStack,
    stackAction: { kind: 'POP', popped: top },
    explanationCode: 'ROLLBACK_POP_NEWER_SAVEPOINT',
  };
}

function stepReleaseSearch(
  state: ReleaseSearchState,
  stack: StackSnapshot,
  top: StackSymbol,
): TransitionStepResult {
  if (top.kind !== 'SAVEPOINT') {
    return {
      kind: 'REJECT_STEP',
      rule: 'R13',
      consumedInput: false,
      nextState: REJECT_STATE,
      nextStack: cloneStack(stack),
      stackAction: NO_STACK_ACTION,
      explanationCode: 'RELEASE_TARGET_NOT_IN_SCOPE',
    };
  }

  const { stack: nextStack } = popSymbol(stack);
  if (top.id === state.id) {
    return {
      kind: 'EPSILON_STEP',
      rule: 'R10',
      consumedInput: false,
      nextState: NORMAL_STATE,
      nextStack,
      stackAction: { kind: 'POP', popped: top },
      explanationCode: 'RELEASE_POP_TARGET',
    };
  }

  return {
    kind: 'EPSILON_STEP',
    rule: 'R11',
    consumedInput: false,
    nextState: { kind: 'RELEASE_SEARCH', id: state.id },
    nextStack,
    stackAction: { kind: 'POP', popped: top },
    explanationCode: 'RELEASE_POP_NEWER_SAVEPOINT',
  };
}

export const stepTransition: StepTransitionFn = (config, stepInput) => {
  const top = topSymbol(config.stack);

  switch (config.state.kind) {
    case 'NORMAL':
      return stepInput.kind === 'INPUT'
        ? stepNormal(config.stack, top, stepInput.symbol)
        : DISABLED_STEP;

    case 'ROLLBACK_SEARCH':
      return stepInput.kind === 'EPSILON'
        ? stepRollbackSearch(config.state, config.stack, top)
        : DISABLED_STEP;

    case 'RELEASE_SEARCH':
      return stepInput.kind === 'EPSILON'
        ? stepReleaseSearch(config.state, config.stack, top)
        : DISABLED_STEP;

    case 'REJECT':
      // R14 absorbs only real input symbols (a in Sigma), never epsilon.
      if (stepInput.kind === 'EPSILON') {
        return DISABLED_STEP;
      }

      return {
        kind: 'REJECT_STEP',
        rule: 'R14',
        consumedInput: true,
        nextState: REJECT_STATE,
        nextStack: cloneStack(config.stack),
        stackAction: NO_STACK_ACTION,
        explanationCode: 'REJECT_ABSORB_INPUT',
      };
  }
};

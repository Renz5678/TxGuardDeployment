/**
 * Immutable DPDA trace event and stack snapshot builders.
 * Invariants: every recorded stack snapshot, state, and operation copy is
 * unaliased and frozen so later transitions cannot mutate earlier frames.
 */
import { BOTTOM_SYMBOL, BOUNDARY_SYMBOL, cloneStack } from './stack.ts';
import type {
  AutomatonState,
  BottomStackSymbol,
  EpsilonTransitionEvent,
  InputTransitionEvent,
  NormalState,
  Operation,
  RejectState,
  RejectTransitionStep,
  SearchState,
  StackFrameSymbol,
  StackSnapshot,
  TransitionStepResult,
} from './types.ts';

const NORMAL_STATE: NormalState = Object.freeze({ kind: 'NORMAL' });
const REJECT_STATE: RejectState = Object.freeze({ kind: 'REJECT' });

export type InputEnabledStep =
  | Extract<TransitionStepResult, { readonly kind: 'INPUT_STEP' }>
  | Extract<RejectTransitionStep, { readonly consumedInput: true }>;

export type EpsilonEnabledStep =
  | Extract<TransitionStepResult, { readonly kind: 'EPSILON_STEP' }>
  | Extract<RejectTransitionStep, { readonly consumedInput: false }>;

export type CreateInputTransitionEventParams = {
  readonly step: number;
  readonly operation: Operation;
  readonly beforeState: AutomatonState;
  readonly beforeStack: StackSnapshot;
  readonly transition: InputEnabledStep;
};

export type CreateEpsilonTransitionEventParams = {
  readonly step: number;
  readonly triggeringLine: number;
  readonly beforeState: SearchState;
  readonly beforeStack: StackSnapshot;
  readonly transition: EpsilonEnabledStep;
};

function freezeFrameSymbol(symbol: StackFrameSymbol): StackFrameSymbol {
  switch (symbol.kind) {
    case 'BOUNDARY':
      return BOUNDARY_SYMBOL;
    case 'SAVEPOINT':
      return Object.freeze({ kind: 'SAVEPOINT', id: symbol.id });
  }
}

export function freezeStackSnapshot(stack: StackSnapshot): StackSnapshot {
  const [, ...frames] = cloneStack(stack);
  const snapshot: [BottomStackSymbol, ...StackFrameSymbol[]] = [
    BOTTOM_SYMBOL,
    ...frames.map(freezeFrameSymbol),
  ];
  return Object.freeze(snapshot);
}

function freezeSearchState(state: SearchState): SearchState {
  switch (state.kind) {
    case 'ROLLBACK_SEARCH':
      return Object.freeze({ kind: 'ROLLBACK_SEARCH', id: state.id });
    case 'RELEASE_SEARCH':
      return Object.freeze({ kind: 'RELEASE_SEARCH', id: state.id });
  }
}

function freezeState(state: AutomatonState): AutomatonState {
  switch (state.kind) {
    case 'NORMAL':
      return NORMAL_STATE;
    case 'REJECT':
      return REJECT_STATE;
    case 'ROLLBACK_SEARCH':
    case 'RELEASE_SEARCH':
      return freezeSearchState(state);
  }
}

function freezeOperation(operation: Operation): Operation {
  switch (operation.kind) {
    case 'BEGIN':
    case 'COMMIT':
      return Object.freeze({
        kind: operation.kind,
        line: operation.line,
        index: operation.index,
        raw: operation.raw,
      });
    case 'SAVE':
    case 'ROLLBACK':
    case 'RELEASE':
      return Object.freeze({
        kind: operation.kind,
        id: operation.id,
        line: operation.line,
        index: operation.index,
        raw: operation.raw,
      });
  }
}

export function createInputTransitionEvent(
  params: CreateInputTransitionEventParams,
): InputTransitionEvent {
  const { step, operation, beforeState, beforeStack, transition } = params;
  return Object.freeze({
    step,
    rule: transition.rule,
    input: freezeOperation(operation),
    consumedInput: true,
    triggeringLine: operation.line,
    beforeState: freezeState(beforeState),
    afterState: freezeState(transition.nextState),
    beforeStack: freezeStackSnapshot(beforeStack),
    afterStack: freezeStackSnapshot(transition.nextStack),
    explanationCode: transition.explanationCode,
  });
}

export function createEpsilonTransitionEvent(
  params: CreateEpsilonTransitionEventParams,
): EpsilonTransitionEvent {
  const { step, triggeringLine, beforeState, beforeStack, transition } = params;
  return Object.freeze({
    step,
    rule: transition.rule,
    input: null,
    consumedInput: false,
    triggeringLine,
    beforeState: freezeSearchState(beforeState),
    afterState: freezeState(transition.nextState),
    beforeStack: freezeStackSnapshot(beforeStack),
    afterStack: freezeStackSnapshot(transition.nextStack),
    explanationCode: transition.explanationCode,
  });
}

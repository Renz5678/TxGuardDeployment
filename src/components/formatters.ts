/**
 * Shared pure display formatters for UI panels.
 * Invariant: stacks deeper than COMPACT_STACK_LIMIT collapse middle entries while preserving Z0 and depth.
 */
import type {
  AutomatonState,
  RejectedValidationResult,
  SavepointId,
  StackSnapshot,
  StackSymbol,
  TransitionEvent,
} from '../engine/types.ts';

export const COMPACT_STACK_LIMIT = 12;
export const COMPACT_STACK_TAIL = 4;

export function formatAutomatonState(state: AutomatonState): string {
  switch (state.kind) {
    case 'NORMAL':
      return 'q₀';
    case 'ROLLBACK_SEARCH':
      return `qRB(${state.id})`;
    case 'RELEASE_SEARCH':
      return `qRL(${state.id})`;
    case 'REJECT':
      return 'qreject';
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

export function formatStackSymbol(symbol: StackSymbol): string {
  switch (symbol.kind) {
    case 'BOTTOM':
      return 'Z₀';
    case 'BOUNDARY':
      return 'B';
    case 'SAVEPOINT':
      return `S(${symbol.id})`;
    default: {
      const exhaustive: never = symbol;
      return exhaustive;
    }
  }
}

export function formatStackSnapshot(stack: StackSnapshot): string {
  if (stack.length <= COMPACT_STACK_LIMIT) {
    return `[${stack.map(formatStackSymbol).join(', ')}]`;
  }
  const bottom = stack[0];
  const tail = stack.slice(-COMPACT_STACK_TAIL).map(formatStackSymbol);
  return `[${bottom ? formatStackSymbol(bottom) : 'Z₀'}, …, ${tail.join(', ')}] (depth ${stack.length})`;
}

export function extractRejectionTargetId(
  result: RejectedValidationResult,
): SavepointId | undefined {
  const lastEvent: TransitionEvent | undefined =
    result.events[result.events.length - 1];
  if (lastEvent === undefined) {
    return undefined;
  }

  if (lastEvent.input !== null) {
    return 'id' in lastEvent.input ? lastEvent.input.id : undefined;
  }

  return lastEvent.beforeState.id;
}

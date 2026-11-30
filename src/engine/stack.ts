/**
 * Invariants: Z0 stays at index 0 and appears once, rightmost symbol is top,
 * and every mutating helper returns one unaliased StackSnapshot.
 */
import type {
  BottomStackSymbol,
  BoundaryStackSymbol,
  StackFrameSymbol,
  StackSnapshot,
  StackSymbol,
} from './types.ts';

export const BOTTOM_SYMBOL: BottomStackSymbol = Object.freeze({
  kind: 'BOTTOM',
});

export const BOUNDARY_SYMBOL: BoundaryStackSymbol = Object.freeze({
  kind: 'BOUNDARY',
});

function validateAndReadTop(stack: StackSnapshot): StackSymbol {
  if (stack.length === 0 || stack[0].kind !== 'BOTTOM') {
    throw new Error('Stack invariant violated: Z0 must be at index 0.');
  }

  let top: StackSymbol = stack[0];
  let index = 0;
  for (const symbol of stack) {
    if (index > 0 && symbol.kind === 'BOTTOM') {
      throw new Error(
        'Stack invariant violated: Z0 must appear once at index 0.',
      );
    }
    top = symbol;
    index += 1;
  }

  return top;
}

export function createInitialStack(): StackSnapshot {
  return [BOTTOM_SYMBOL];
}

export function cloneStack(stack: StackSnapshot): StackSnapshot {
  validateAndReadTop(stack);
  return [...stack];
}

export function topSymbol(stack: StackSnapshot): StackSymbol {
  return validateAndReadTop(stack);
}

export function pushSymbol(
  stack: StackSnapshot,
  symbol: StackFrameSymbol,
): StackSnapshot {
  validateAndReadTop(stack);
  return [...stack, symbol];
}

export function popSymbol(stack: StackSnapshot): {
  readonly stack: StackSnapshot;
  readonly popped: StackFrameSymbol;
} {
  const top = validateAndReadTop(stack);
  if (top.kind === 'BOTTOM') {
    throw new Error('Stack invariant violated: cannot pop Z0.');
  }

  const nextStack: [BottomStackSymbol, ...StackFrameSymbol[]] = [...stack];
  nextStack.pop();
  return {
    stack: nextStack,
    popped: top,
  };
}

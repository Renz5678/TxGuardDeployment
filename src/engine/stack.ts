/**
 * Invariants: Z0 stays at index 0 and appears once, rightmost symbol is top,
 * and every helper returns an unaliased StackSnapshot.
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

function readValidFrames(stack: StackSnapshot): StackFrameSymbol[] {
  if (stack.length === 0 || stack[0].kind !== 'BOTTOM') {
    throw new Error('Stack invariant violated: Z0 must be at index 0.');
  }

  const frames: StackFrameSymbol[] = [];
  for (const symbol of stack.slice(1)) {
    if (symbol.kind === 'BOTTOM') {
      throw new Error(
        'Stack invariant violated: Z0 must appear once at index 0.',
      );
    }
    frames.push(symbol);
  }

  return frames;
}

export function createInitialStack(): StackSnapshot {
  return [BOTTOM_SYMBOL];
}

export function cloneStack(stack: StackSnapshot): StackSnapshot {
  return [BOTTOM_SYMBOL, ...readValidFrames(stack)];
}

export function topSymbol(stack: StackSnapshot): StackSymbol {
  const frames = readValidFrames(stack);
  return frames[frames.length - 1] ?? BOTTOM_SYMBOL;
}

export function pushSymbol(
  stack: StackSnapshot,
  symbol: StackFrameSymbol,
): StackSnapshot {
  return [BOTTOM_SYMBOL, ...readValidFrames(stack), symbol];
}

export function popSymbol(stack: StackSnapshot): {
  readonly stack: StackSnapshot;
  readonly popped: StackFrameSymbol;
} {
  const frames = readValidFrames(stack);
  const popped = frames.pop();
  if (!popped) {
    throw new Error('Stack invariant violated: cannot pop Z0.');
  }

  return {
    stack: [BOTTOM_SYMBOL, ...frames],
    popped,
  };
}

import { describe, expect, it } from 'vitest';
import { SAVEPOINT_IDS } from './config.ts';
import {
  BOTTOM_SYMBOL,
  BOUNDARY_SYMBOL,
  cloneStack,
  createInitialStack,
  popSymbol,
  pushSymbol,
  topSymbol,
} from './stack.ts';
import type { StackSnapshot, StackSymbol } from './types.ts';

function asUnsafeStack(symbols: readonly StackSymbol[]): StackSnapshot {
  return symbols as unknown as StackSnapshot;
}

describe('DPDA immutable stack primitives', () => {
  it('exposes frozen canonical Z0 and B symbol constants', () => {
    expect(BOTTOM_SYMBOL).toEqual({ kind: 'BOTTOM' });
    expect(BOUNDARY_SYMBOL).toEqual({ kind: 'BOUNDARY' });
    expect(Object.isFrozen(BOTTOM_SYMBOL)).toBe(true);
    expect(Object.isFrozen(BOUNDARY_SYMBOL)).toBe(true);
  });

  it('creates fresh initial [Z0] stacks without aliasing', () => {
    const first = createInitialStack();
    const second = createInitialStack();

    expect(first).toEqual([{ kind: 'BOTTOM' }]);
    expect(second).toEqual([{ kind: 'BOTTOM' }]);
    expect(Object.is(first, second)).toBe(false);
  });

  it('reads the rightmost symbol as top across Z0, B, and S(x)', () => {
    const initial = createInitialStack();
    const withBoundary: StackSnapshot = [BOTTOM_SYMBOL, BOUNDARY_SYMBOL];
    const withSavepoints: StackSnapshot = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'SAVEPOINT', id: 'b' },
    ];
    const nestedBoundary: StackSnapshot = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
      BOUNDARY_SYMBOL,
    ];

    expect(topSymbol(initial)).toEqual({ kind: 'BOTTOM' });
    expect(topSymbol(withBoundary)).toEqual({ kind: 'BOUNDARY' });
    expect(topSymbol(withSavepoints)).toEqual({ kind: 'SAVEPOINT', id: 'b' });
    expect(topSymbol(nestedBoundary)).toEqual({ kind: 'BOUNDARY' });
  });

  it('pushes B and every S(x) onto the rightmost end without mutating the input snapshot', () => {
    const initial = createInitialStack();
    const withBoundary = pushSymbol(initial, BOUNDARY_SYMBOL);

    expect(initial).toEqual([{ kind: 'BOTTOM' }]);
    expect(withBoundary).toEqual([{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }]);
    expect(Object.is(initial, withBoundary)).toBe(false);

    let current = withBoundary;
    for (const id of SAVEPOINT_IDS) {
      const next = pushSymbol(current, { kind: 'SAVEPOINT', id });
      expect(topSymbol(next)).toEqual({ kind: 'SAVEPOINT', id });
      expect(next.length).toBe(current.length + 1);
      expect(Object.is(current, next)).toBe(false);
      current = next;
    }

    const withDuplicate = pushSymbol(current, { kind: 'SAVEPOINT', id: 'a' });
    const withNestedBoundary = pushSymbol(withDuplicate, BOUNDARY_SYMBOL);

    expect(topSymbol(withDuplicate)).toEqual({ kind: 'SAVEPOINT', id: 'a' });
    expect(topSymbol(withNestedBoundary)).toEqual({ kind: 'BOUNDARY' });
    expect(current.length).toBe(2 + SAVEPOINT_IDS.length);
  });

  it('pops only the rightmost frame without mutating the input snapshot', () => {
    const stack: StackSnapshot = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'SAVEPOINT', id: 'a' },
      BOUNDARY_SYMBOL,
    ];

    const poppedNestedB = popSymbol(stack);
    expect(poppedNestedB.popped).toEqual({ kind: 'BOUNDARY' });
    expect(poppedNestedB.stack).toEqual([
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'SAVEPOINT', id: 'a' },
    ]);
    expect(Object.is(stack, poppedNestedB.stack)).toBe(false);
    expect(stack.length).toBe(5);

    const poppedDuplicate = popSymbol(poppedNestedB.stack);
    expect(poppedDuplicate.popped).toEqual({ kind: 'SAVEPOINT', id: 'a' });
    expect(poppedDuplicate.stack).toEqual([
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
    ]);

    const poppedFirstSavepoint = popSymbol(poppedDuplicate.stack);
    const poppedOuterB = popSymbol(poppedFirstSavepoint.stack);

    expect(poppedOuterB.popped).toEqual({ kind: 'BOUNDARY' });
    expect(poppedOuterB.stack).toEqual([BOTTOM_SYMBOL]);
  });

  it('throws an invariant error when attempting to pop Z0', () => {
    expect(() => popSymbol(createInitialStack())).toThrow(/Z0|bottom/i);
  });

  it('clones snapshots into independent arrays so external mutation cannot alias', () => {
    const backing: StackSymbol[] = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'c' },
    ];
    const snapshot = asUnsafeStack(backing);
    const cloned = cloneStack(snapshot);

    expect(cloned).toEqual(snapshot);
    expect(Object.is(snapshot, cloned)).toBe(false);

    backing.push({ kind: 'SAVEPOINT', id: 'd' });
    expect(cloned).toEqual([
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'c' },
    ]);
  });

  it('rejects malformed runtime stacks that violate the single-Z0-at-index-0 invariant', () => {
    const malformedCases: readonly StackSnapshot[] = [
      asUnsafeStack([]),
      asUnsafeStack([BOUNDARY_SYMBOL]),
      asUnsafeStack([{ kind: 'SAVEPOINT', id: 'a' }, BOTTOM_SYMBOL]),
      asUnsafeStack([BOTTOM_SYMBOL, BOTTOM_SYMBOL]),
      asUnsafeStack([BOTTOM_SYMBOL, BOUNDARY_SYMBOL, BOTTOM_SYMBOL]),
    ];

    for (const invalid of malformedCases) {
      expect(() => topSymbol(invalid)).toThrow(/Z0|bottom/i);
      expect(() => cloneStack(invalid)).toThrow(/Z0|bottom/i);
      expect(() => pushSymbol(invalid, BOUNDARY_SYMBOL)).toThrow(/Z0|bottom/i);
      expect(() => popSymbol(invalid)).toThrow(/Z0|bottom/i);
    }
  });
});

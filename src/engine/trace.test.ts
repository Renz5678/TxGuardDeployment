import { describe, expect, it } from 'vitest';
import { BOTTOM_SYMBOL, BOUNDARY_SYMBOL, createInitialStack } from './stack.ts';
import {
  createEpsilonTransitionEvent,
  createInputTransitionEvent,
  freezeStackSnapshot,
} from './trace.ts';
import type {
  AutomatonState,
  Operation,
  SearchState,
  StackFrameSymbol,
  StackSnapshot,
  StackSymbol,
} from './types.ts';

describe('trace snapshot and event builders', () => {
  it('freezeStackSnapshot returns a deeply frozen, unaliased Z0-anchored stack', () => {
    const spA = { kind: 'SAVEPOINT', id: 'a' } as const;
    const input: [typeof BOTTOM_SYMBOL, ...StackFrameSymbol[]] = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      spA,
    ];

    const snapshot = freezeStackSnapshot(input);

    expect(snapshot).toEqual([BOTTOM_SYMBOL, BOUNDARY_SYMBOL, spA]);
    expect(Object.is(input, snapshot)).toBe(false);
    expect(Object.isFrozen(snapshot)).toBe(true);
    expect(Object.isFrozen(snapshot[0])).toBe(true);
    expect(Object.isFrozen(snapshot[1])).toBe(true);
    expect(Object.isFrozen(snapshot[2])).toBe(true);
    expect(Object.is(snapshot[2], spA)).toBe(false);

    input[2] = BOUNDARY_SYMBOL;
    expect(snapshot[2]).toEqual({ kind: 'SAVEPOINT', id: 'a' });
  });

  it('freezeStackSnapshot rejects malformed stacks via stack invariants', () => {
    const empty = [] as unknown as StackSnapshot;
    const duplicateBottom = [
      BOTTOM_SYMBOL,
      BOTTOM_SYMBOL,
    ] as readonly StackSymbol[] as unknown as StackSnapshot;

    expect(() => freezeStackSnapshot(empty)).toThrow(/Z0|bottom/i);
    expect(() => freezeStackSnapshot(duplicateBottom)).toThrow(/Z0|bottom/i);
  });

  it('createInputTransitionEvent builds frozen unaliased input and rejecting events', () => {
    const bareOp: Operation = {
      kind: 'BEGIN',
      line: 2,
      index: 0,
      raw: '  BEGIN  ',
    };
    const beforeState: AutomatonState = { kind: 'NORMAL' };
    const beforeStack = createInitialStack();
    const afterStack: StackSnapshot = [BOTTOM_SYMBOL, BOUNDARY_SYMBOL];

    const acceptEvent = createInputTransitionEvent({
      step: 1,
      operation: bareOp,
      beforeState,
      beforeStack,
      transition: {
        kind: 'INPUT_STEP',
        rule: 'R1',
        consumedInput: true,
        nextState: { kind: 'NORMAL' },
        nextStack: afterStack,
        stackAction: { kind: 'PUSH', symbol: BOUNDARY_SYMBOL },
        explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
      },
    });

    expect(acceptEvent).toEqual({
      step: 1,
      rule: 'R1',
      input: { kind: 'BEGIN', line: 2, index: 0, raw: '  BEGIN  ' },
      consumedInput: true,
      triggeringLine: 2,
      beforeState: { kind: 'NORMAL' },
      afterState: { kind: 'NORMAL' },
      beforeStack: [BOTTOM_SYMBOL],
      afterStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
      explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
    });
    expect(Object.isFrozen(acceptEvent)).toBe(true);
    expect(Object.isFrozen(acceptEvent.input)).toBe(true);
    expect(Object.isFrozen(acceptEvent.beforeState)).toBe(true);
    expect(Object.isFrozen(acceptEvent.afterState)).toBe(true);
    expect(Object.isFrozen(acceptEvent.beforeStack)).toBe(true);
    expect(Object.isFrozen(acceptEvent.afterStack)).toBe(true);
    expect(Object.is(acceptEvent.beforeStack, acceptEvent.afterStack)).toBe(
      false,
    );
    expect(Object.is(acceptEvent.input, bareOp)).toBe(false);

    const namedOp: Operation = {
      kind: 'ROLLBACK',
      id: 'b',
      line: 5,
      index: 3,
      raw: 'ROLLBACK(b)',
    };
    const searchEvent = createInputTransitionEvent({
      step: 4,
      operation: namedOp,
      beforeState: { kind: 'NORMAL' },
      beforeStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
      transition: {
        kind: 'INPUT_STEP',
        rule: 'R6',
        consumedInput: true,
        nextState: { kind: 'ROLLBACK_SEARCH', id: 'b' },
        nextStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
        stackAction: { kind: 'NONE' },
        explanationCode: 'ENTER_ROLLBACK_SEARCH',
      },
    });

    expect(searchEvent.input).toEqual(namedOp);
    expect(Object.is(searchEvent.input, namedOp)).toBe(false);
    expect(Object.isFrozen(searchEvent.afterState)).toBe(true);

    const rejectEvent = createInputTransitionEvent({
      step: 1,
      operation: { kind: 'COMMIT', line: 1, index: 0, raw: 'COMMIT' },
      beforeState: { kind: 'NORMAL' },
      beforeStack: createInitialStack(),
      transition: {
        kind: 'REJECT_STEP',
        rule: 'R5',
        consumedInput: true,
        nextState: { kind: 'REJECT' },
        nextStack: createInitialStack(),
        stackAction: { kind: 'NONE' },
        explanationCode: 'NO_ACTIVE_TRANSACTION_FOR_COMMIT',
      },
    });

    expect(rejectEvent.rule).toBe('R5');
    expect(rejectEvent.afterState).toEqual({ kind: 'REJECT' });
    expect(Object.isFrozen(rejectEvent.afterState)).toBe(true);

    const trapEvent = createInputTransitionEvent({
      step: 2,
      operation: { kind: 'BEGIN', line: 2, index: 1, raw: 'BEGIN' },
      beforeState: { kind: 'REJECT' },
      beforeStack: createInitialStack(),
      transition: {
        kind: 'REJECT_STEP',
        rule: 'R14',
        consumedInput: true,
        nextState: { kind: 'REJECT' },
        nextStack: createInitialStack(),
        stackAction: { kind: 'NONE' },
        explanationCode: 'REJECT_ABSORB_INPUT',
      },
    });

    expect(trapEvent.rule).toBe('R14');
    expect(trapEvent.beforeState).toEqual({ kind: 'REJECT' });
    expect(Object.isFrozen(trapEvent.beforeState)).toBe(true);
  });

  it('createEpsilonTransitionEvent builds frozen unaliased search and reject epsilon events', () => {
    const beforeState: SearchState = { kind: 'RELEASE_SEARCH', id: 'a' };
    const beforeStack: StackSnapshot = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'SAVEPOINT', id: 'c' },
    ];
    const afterStack: StackSnapshot = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
    ];

    const popEvent = createEpsilonTransitionEvent({
      step: 5,
      triggeringLine: 4,
      beforeState,
      beforeStack,
      transition: {
        kind: 'EPSILON_STEP',
        rule: 'R11',
        consumedInput: false,
        nextState: { kind: 'RELEASE_SEARCH', id: 'a' },
        nextStack: afterStack,
        stackAction: { kind: 'POP', popped: { kind: 'SAVEPOINT', id: 'c' } },
        explanationCode: 'RELEASE_POP_NEWER_SAVEPOINT',
      },
    });

    expect(popEvent).toEqual({
      step: 5,
      rule: 'R11',
      input: null,
      consumedInput: false,
      triggeringLine: 4,
      beforeState: { kind: 'RELEASE_SEARCH', id: 'a' },
      afterState: { kind: 'RELEASE_SEARCH', id: 'a' },
      beforeStack,
      afterStack,
      explanationCode: 'RELEASE_POP_NEWER_SAVEPOINT',
    });
    expect(Object.isFrozen(popEvent)).toBe(true);
    expect(Object.isFrozen(popEvent.beforeState)).toBe(true);
    expect(Object.isFrozen(popEvent.afterState)).toBe(true);
    expect(Object.isFrozen(popEvent.beforeStack)).toBe(true);
    expect(Object.isFrozen(popEvent.afterStack)).toBe(true);
    expect(Object.is(popEvent.beforeState, beforeState)).toBe(false);
    expect(Object.is(popEvent.beforeStack, popEvent.afterStack)).toBe(false);

    const rejectEpsilon = createEpsilonTransitionEvent({
      step: 6,
      triggeringLine: 4,
      beforeState: { kind: 'ROLLBACK_SEARCH', id: 'b' },
      beforeStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
      transition: {
        kind: 'REJECT_STEP',
        rule: 'R12',
        consumedInput: false,
        nextState: { kind: 'REJECT' },
        nextStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
        stackAction: { kind: 'NONE' },
        explanationCode: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
      },
    });

    expect(rejectEpsilon.rule).toBe('R12');
    expect(rejectEpsilon.input).toBeNull();
    expect(rejectEpsilon.consumedInput).toBe(false);
    expect(rejectEpsilon.triggeringLine).toBe(4);
    expect(Object.isFrozen(rejectEpsilon.beforeState)).toBe(true);
    expect(Object.isFrozen(rejectEpsilon.afterState)).toBe(true);
  });
});

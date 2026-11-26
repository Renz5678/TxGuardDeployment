import { describe, expect, it } from 'vitest';
import { SAVEPOINT_IDS } from './config.ts';
import { BOTTOM_SYMBOL, BOUNDARY_SYMBOL, createInitialStack } from './stack.ts';
import { stepTransition } from './transitions.ts';
import type {
  AutomatonState,
  InputSymbol,
  SavepointId,
  StackSnapshot,
} from './types.ts';

const NORMAL_STATE: AutomatonState = { kind: 'NORMAL' };
const REJECT_STATE: AutomatonState = { kind: 'REJECT' };

function savepoint(id: SavepointId) {
  return { kind: 'SAVEPOINT', id } as const;
}

function legalTopStacks(): readonly StackSnapshot[] {
  return [
    createInitialStack(),
    [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
    ...SAVEPOINT_IDS.map((id): StackSnapshot => [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      savepoint(id),
    ]),
  ];
}

function inputStep(symbol: InputSymbol) {
  return { kind: 'INPUT', symbol } as const;
}

describe('DPDA one-step transitions: normal state (R1-R7)', () => {
  it('R1: pushes B on BEGIN from every legal stack top without mutating input stack', () => {
    for (const stack of legalTopStacks()) {
      const beforeCopy = [...stack];
      const result = stepTransition(
        { state: NORMAL_STATE, stack },
        inputStep({ kind: 'BEGIN' }),
      );

      expect(result).toEqual({
        kind: 'INPUT_STEP',
        rule: 'R1',
        consumedInput: true,
        nextState: NORMAL_STATE,
        nextStack: [...stack, BOUNDARY_SYMBOL],
        stackAction: { kind: 'PUSH', symbol: BOUNDARY_SYMBOL },
        explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
      });
      expect(stack).toEqual(beforeCopy);
      if (result.kind !== 'DISABLED') {
        expect(Object.is(stack, result.nextStack)).toBe(false);
      }
    }
  });

  it('R2a: pushes S(x) above B and above S(y), including duplicate savepoint names', () => {
    for (const id of SAVEPOINT_IDS) {
      const bases: readonly StackSnapshot[] = [
        [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
        [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint('a')],
        [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint(id)],
      ];

      for (const stack of bases) {
        const result = stepTransition(
          { state: NORMAL_STATE, stack },
          inputStep({ kind: 'SAVE', id }),
        );

        expect(result).toEqual({
          kind: 'INPUT_STEP',
          rule: 'R2a',
          consumedInput: true,
          nextState: NORMAL_STATE,
          nextStack: [...stack, savepoint(id)],
          stackAction: { kind: 'PUSH', symbol: savepoint(id) },
          explanationCode: 'PUSH_SAVEPOINT',
        });
        if (result.kind !== 'DISABLED') {
          expect(Object.is(stack, result.nextStack)).toBe(false);
        }
      }
    }
  });

  it('R2b: rejects SAVE(x) on Z0 without mutating or aliasing the stack', () => {
    for (const id of SAVEPOINT_IDS) {
      const stack = createInitialStack();
      const result = stepTransition(
        { state: NORMAL_STATE, stack },
        inputStep({ kind: 'SAVE', id }),
      );

      expect(result).toEqual({
        kind: 'REJECT_STEP',
        rule: 'R2b',
        consumedInput: true,
        nextState: REJECT_STATE,
        nextStack: [BOTTOM_SYMBOL],
        stackAction: { kind: 'NONE' },
        explanationCode: 'NO_ACTIVE_TRANSACTION_FOR_SAVE',
      });
      if (result.kind !== 'DISABLED') {
        expect(Object.is(stack, result.nextStack)).toBe(false);
      }
    }
  });

  it('R3: pops B on COMMIT for top-level and nested transaction boundaries', () => {
    const cases: readonly {
      readonly stack: StackSnapshot;
      readonly expected: StackSnapshot;
    }[] = [
      {
        stack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
        expected: [BOTTOM_SYMBOL],
      },
      {
        stack: [
          BOTTOM_SYMBOL,
          BOUNDARY_SYMBOL,
          savepoint('a'),
          BOUNDARY_SYMBOL,
        ],
        expected: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint('a')],
      },
    ];

    for (const testCase of cases) {
      const result = stepTransition(
        { state: NORMAL_STATE, stack: testCase.stack },
        inputStep({ kind: 'COMMIT' }),
      );

      expect(result).toEqual({
        kind: 'INPUT_STEP',
        rule: 'R3',
        consumedInput: true,
        nextState: NORMAL_STATE,
        nextStack: testCase.expected,
        stackAction: { kind: 'POP', popped: BOUNDARY_SYMBOL },
        explanationCode: 'COMMIT_POP_BOUNDARY',
      });
      if (result.kind !== 'DISABLED') {
        expect(Object.is(testCase.stack, result.nextStack)).toBe(false);
      }
    }
  });

  it('R4: rejects COMMIT when any savepoint S(y) is on top without changing the stack', () => {
    for (const id of SAVEPOINT_IDS) {
      const stack: StackSnapshot = [
        BOTTOM_SYMBOL,
        BOUNDARY_SYMBOL,
        savepoint(id),
      ];
      const result = stepTransition(
        { state: NORMAL_STATE, stack },
        inputStep({ kind: 'COMMIT' }),
      );

      expect(result).toEqual({
        kind: 'REJECT_STEP',
        rule: 'R4',
        consumedInput: true,
        nextState: REJECT_STATE,
        nextStack: stack,
        stackAction: { kind: 'NONE' },
        explanationCode: 'OPEN_SAVEPOINT_BLOCKS_COMMIT',
      });
      if (result.kind !== 'DISABLED') {
        expect(Object.is(stack, result.nextStack)).toBe(false);
      }
    }
  });

  it('R5: rejects COMMIT on Z0 without changing or aliasing the stack', () => {
    const stack = createInitialStack();
    const result = stepTransition(
      { state: NORMAL_STATE, stack },
      inputStep({ kind: 'COMMIT' }),
    );

    expect(result).toEqual({
      kind: 'REJECT_STEP',
      rule: 'R5',
      consumedInput: true,
      nextState: REJECT_STATE,
      nextStack: [BOTTOM_SYMBOL],
      stackAction: { kind: 'NONE' },
      explanationCode: 'NO_ACTIVE_TRANSACTION_FOR_COMMIT',
    });
    if (result.kind !== 'DISABLED') {
      expect(Object.is(stack, result.nextStack)).toBe(false);
    }
  });

  it('R6: enters concrete qRB(x) on ROLLBACK(x) from every legal top without popping', () => {
    for (const id of SAVEPOINT_IDS) {
      for (const stack of legalTopStacks()) {
        const result = stepTransition(
          { state: NORMAL_STATE, stack },
          inputStep({ kind: 'ROLLBACK', id }),
        );

        expect(result).toEqual({
          kind: 'INPUT_STEP',
          rule: 'R6',
          consumedInput: true,
          nextState: { kind: 'ROLLBACK_SEARCH', id },
          nextStack: stack,
          stackAction: { kind: 'NONE' },
          explanationCode: 'ENTER_ROLLBACK_SEARCH',
        });
        if (result.kind !== 'DISABLED') {
          expect(Object.is(stack, result.nextStack)).toBe(false);
        }
      }
    }
  });

  it('R7: enters concrete qRL(x) on RELEASE(x) from every legal top without popping', () => {
    for (const id of SAVEPOINT_IDS) {
      for (const stack of legalTopStacks()) {
        const result = stepTransition(
          { state: NORMAL_STATE, stack },
          inputStep({ kind: 'RELEASE', id }),
        );

        expect(result).toEqual({
          kind: 'INPUT_STEP',
          rule: 'R7',
          consumedInput: true,
          nextState: { kind: 'RELEASE_SEARCH', id },
          nextStack: stack,
          stackAction: { kind: 'NONE' },
          explanationCode: 'ENTER_RELEASE_SEARCH',
        });
        if (result.kind !== 'DISABLED') {
          expect(Object.is(stack, result.nextStack)).toBe(false);
        }
      }
    }
  });

  it('disables epsilon moves in q0 for every legal stack top', () => {
    for (const stack of legalTopStacks()) {
      expect(
        stepTransition({ state: NORMAL_STATE, stack }, { kind: 'EPSILON' }),
      ).toEqual({ kind: 'DISABLED' });
    }
  });
});

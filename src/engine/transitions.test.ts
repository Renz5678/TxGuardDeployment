import { describe, expect, it } from 'vitest';
import { FORMAL_STATE_COUNT, RULE_IDS, SAVEPOINT_IDS } from './config.ts';
import { BOTTOM_SYMBOL, BOUNDARY_SYMBOL, createInitialStack } from './stack.ts';
import { stepTransition } from './transitions.ts';
import type {
  AutomatonState,
  InputSymbol,
  RuleId,
  SavepointId,
  StackSnapshot,
  StackSymbol,
  TransitionStepInput,
} from './types.ts';

const NORMAL_STATE: AutomatonState = { kind: 'NORMAL' };
const REJECT_STATE: AutomatonState = { kind: 'REJECT' };

const ALL_STATES: readonly AutomatonState[] = [
  NORMAL_STATE,
  REJECT_STATE,
  ...SAVEPOINT_IDS.map((id): AutomatonState => ({
    kind: 'ROLLBACK_SEARCH',
    id,
  })),
  ...SAVEPOINT_IDS.map((id): AutomatonState => ({
    kind: 'RELEASE_SEARCH',
    id,
  })),
];

const ALL_INPUT_SYMBOLS: readonly InputSymbol[] = [
  { kind: 'BEGIN' },
  { kind: 'COMMIT' },
  ...SAVEPOINT_IDS.map((id): InputSymbol => ({ kind: 'SAVE', id })),
  ...SAVEPOINT_IDS.map((id): InputSymbol => ({ kind: 'ROLLBACK', id })),
  ...SAVEPOINT_IDS.map((id): InputSymbol => ({ kind: 'RELEASE', id })),
];

const ALL_STEP_INPUTS: readonly TransitionStepInput[] = [
  { kind: 'EPSILON' },
  ...ALL_INPUT_SYMBOLS.map((symbol): TransitionStepInput => ({
    kind: 'INPUT',
    symbol,
  })),
];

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

describe('DPDA one-step transitions: search and reject states (R8-R14)', () => {
  it('R8: retains matching target S(x) on rollback epsilon search and returns to q0', () => {
    for (const id of SAVEPOINT_IDS) {
      const stack: StackSnapshot = [
        BOTTOM_SYMBOL,
        BOUNDARY_SYMBOL,
        savepoint(id),
      ];
      const result = stepTransition(
        { state: { kind: 'ROLLBACK_SEARCH', id }, stack },
        { kind: 'EPSILON' },
      );

      expect(result).toEqual({
        kind: 'EPSILON_STEP',
        rule: 'R8',
        consumedInput: false,
        nextState: NORMAL_STATE,
        nextStack: stack,
        stackAction: { kind: 'NONE' },
        explanationCode: 'ROLLBACK_RETAIN_TARGET',
      });
      if (result.kind !== 'DISABLED') {
        expect(Object.is(stack, result.nextStack)).toBe(false);
      }
    }

    const duplicateStack: StackSnapshot = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      savepoint('a'),
      savepoint('a'),
    ];
    const duplicateResult = stepTransition(
      { state: { kind: 'ROLLBACK_SEARCH', id: 'a' }, stack: duplicateStack },
      { kind: 'EPSILON' },
    );

    expect(duplicateResult).toEqual({
      kind: 'EPSILON_STEP',
      rule: 'R8',
      consumedInput: false,
      nextState: NORMAL_STATE,
      nextStack: duplicateStack,
      stackAction: { kind: 'NONE' },
      explanationCode: 'ROLLBACK_RETAIN_TARGET',
    });
  });

  it('R9: pops newer non-matching savepoint S(y) and stays in qRB(x)', () => {
    for (const target of SAVEPOINT_IDS) {
      for (const newer of SAVEPOINT_IDS) {
        if (newer === target) {
          continue;
        }

        const stack: StackSnapshot = [
          BOTTOM_SYMBOL,
          BOUNDARY_SYMBOL,
          savepoint(target),
          savepoint(newer),
        ];
        const result = stepTransition(
          { state: { kind: 'ROLLBACK_SEARCH', id: target }, stack },
          { kind: 'EPSILON' },
        );

        expect(result).toEqual({
          kind: 'EPSILON_STEP',
          rule: 'R9',
          consumedInput: false,
          nextState: { kind: 'ROLLBACK_SEARCH', id: target },
          nextStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint(target)],
          stackAction: { kind: 'POP', popped: savepoint(newer) },
          explanationCode: 'ROLLBACK_POP_NEWER_SAVEPOINT',
        });
        if (result.kind !== 'DISABLED') {
          expect(Object.is(stack, result.nextStack)).toBe(false);
        }
      }
    }
  });

  it('R10: pops matching target S(x) on release epsilon search, removing only nearest duplicate', () => {
    for (const id of SAVEPOINT_IDS) {
      const stack: StackSnapshot = [
        BOTTOM_SYMBOL,
        BOUNDARY_SYMBOL,
        savepoint(id),
      ];
      const result = stepTransition(
        { state: { kind: 'RELEASE_SEARCH', id }, stack },
        { kind: 'EPSILON' },
      );

      expect(result).toEqual({
        kind: 'EPSILON_STEP',
        rule: 'R10',
        consumedInput: false,
        nextState: NORMAL_STATE,
        nextStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
        stackAction: { kind: 'POP', popped: savepoint(id) },
        explanationCode: 'RELEASE_POP_TARGET',
      });
      if (result.kind !== 'DISABLED') {
        expect(Object.is(stack, result.nextStack)).toBe(false);
      }
    }

    const duplicateStack: StackSnapshot = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      savepoint('a'),
      savepoint('a'),
    ];
    const duplicateResult = stepTransition(
      { state: { kind: 'RELEASE_SEARCH', id: 'a' }, stack: duplicateStack },
      { kind: 'EPSILON' },
    );

    expect(duplicateResult).toEqual({
      kind: 'EPSILON_STEP',
      rule: 'R10',
      consumedInput: false,
      nextState: NORMAL_STATE,
      nextStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint('a')],
      stackAction: { kind: 'POP', popped: savepoint('a') },
      explanationCode: 'RELEASE_POP_TARGET',
    });
  });

  it('R11: pops newer non-matching savepoint S(y) and stays in qRL(x)', () => {
    for (const target of SAVEPOINT_IDS) {
      for (const newer of SAVEPOINT_IDS) {
        if (newer === target) {
          continue;
        }

        const stack: StackSnapshot = [
          BOTTOM_SYMBOL,
          BOUNDARY_SYMBOL,
          savepoint(target),
          savepoint(newer),
        ];
        const result = stepTransition(
          { state: { kind: 'RELEASE_SEARCH', id: target }, stack },
          { kind: 'EPSILON' },
        );

        expect(result).toEqual({
          kind: 'EPSILON_STEP',
          rule: 'R11',
          consumedInput: false,
          nextState: { kind: 'RELEASE_SEARCH', id: target },
          nextStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint(target)],
          stackAction: { kind: 'POP', popped: savepoint(newer) },
          explanationCode: 'RELEASE_POP_NEWER_SAVEPOINT',
        });
        if (result.kind !== 'DISABLED') {
          expect(Object.is(stack, result.nextStack)).toBe(false);
        }
      }
    }
  });

  it('R12: rejects rollback search at Z0 or B without crossing into outer scope', () => {
    for (const id of SAVEPOINT_IDS) {
      const blockedStacks: readonly StackSnapshot[] = [
        createInitialStack(),
        [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
        [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint(id), BOUNDARY_SYMBOL],
      ];

      for (const stack of blockedStacks) {
        const result = stepTransition(
          { state: { kind: 'ROLLBACK_SEARCH', id }, stack },
          { kind: 'EPSILON' },
        );

        expect(result).toEqual({
          kind: 'REJECT_STEP',
          rule: 'R12',
          consumedInput: false,
          nextState: REJECT_STATE,
          nextStack: stack,
          stackAction: { kind: 'NONE' },
          explanationCode: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
        });
        if (result.kind !== 'DISABLED') {
          expect(Object.is(stack, result.nextStack)).toBe(false);
        }
      }
    }
  });

  it('R13: rejects release search at Z0 or B without crossing into outer scope', () => {
    for (const id of SAVEPOINT_IDS) {
      const blockedStacks: readonly StackSnapshot[] = [
        createInitialStack(),
        [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
        [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint(id), BOUNDARY_SYMBOL],
      ];

      for (const stack of blockedStacks) {
        const result = stepTransition(
          { state: { kind: 'RELEASE_SEARCH', id }, stack },
          { kind: 'EPSILON' },
        );

        expect(result).toEqual({
          kind: 'REJECT_STEP',
          rule: 'R13',
          consumedInput: false,
          nextState: REJECT_STATE,
          nextStack: stack,
          stackAction: { kind: 'NONE' },
          explanationCode: 'RELEASE_TARGET_NOT_IN_SCOPE',
        });
        if (result.kind !== 'DISABLED') {
          expect(Object.is(stack, result.nextStack)).toBe(false);
        }
      }
    }
  });

  it('R14: absorbs every symbol in Sigma on every legal stack top in qreject and disables epsilon', () => {
    for (const stack of legalTopStacks()) {
      expect(
        stepTransition({ state: REJECT_STATE, stack }, { kind: 'EPSILON' }),
      ).toEqual({ kind: 'DISABLED' });

      for (const symbol of ALL_INPUT_SYMBOLS) {
        const result = stepTransition(
          { state: REJECT_STATE, stack },
          inputStep(symbol),
        );

        expect(result).toEqual({
          kind: 'REJECT_STEP',
          rule: 'R14',
          consumedInput: true,
          nextState: REJECT_STATE,
          nextStack: stack,
          stackAction: { kind: 'NONE' },
          explanationCode: 'REJECT_ABSORB_INPUT',
        });
        if (result.kind !== 'DISABLED') {
          expect(Object.is(stack, result.nextStack)).toBe(false);
        }
      }
    }
  });

  it('chains R6->R9->R8, R7->R11->R10, and R6->R9->R12 preserving partial pops at rejection', () => {
    const startStack: StackSnapshot = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      savepoint('a'),
      savepoint('b'),
    ];

    const r6 = stepTransition(
      { state: NORMAL_STATE, stack: startStack },
      inputStep({ kind: 'ROLLBACK', id: 'a' }),
    );
    expect(r6.kind).toBe('INPUT_STEP');
    if (r6.kind !== 'INPUT_STEP') {
      throw new Error('Expected R6');
    }
    const r9 = stepTransition(
      { state: r6.nextState, stack: r6.nextStack },
      { kind: 'EPSILON' },
    );
    expect(r9.kind).toBe('EPSILON_STEP');
    if (r9.kind !== 'EPSILON_STEP') {
      throw new Error('Expected R9');
    }
    const r8 = stepTransition(
      { state: r9.nextState, stack: r9.nextStack },
      { kind: 'EPSILON' },
    );
    expect(r8).toMatchObject({
      kind: 'EPSILON_STEP',
      rule: 'R8',
      nextState: NORMAL_STATE,
      nextStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint('a')],
    });

    const r7 = stepTransition(
      { state: NORMAL_STATE, stack: startStack },
      inputStep({ kind: 'RELEASE', id: 'a' }),
    );
    expect(r7.kind).toBe('INPUT_STEP');
    if (r7.kind !== 'INPUT_STEP') {
      throw new Error('Expected R7');
    }
    const r11 = stepTransition(
      { state: r7.nextState, stack: r7.nextStack },
      { kind: 'EPSILON' },
    );
    expect(r11.kind).toBe('EPSILON_STEP');
    if (r11.kind !== 'EPSILON_STEP') {
      throw new Error('Expected R11');
    }
    const r10 = stepTransition(
      { state: r11.nextState, stack: r11.nextStack },
      { kind: 'EPSILON' },
    );
    expect(r10).toMatchObject({
      kind: 'EPSILON_STEP',
      rule: 'R10',
      nextState: NORMAL_STATE,
      nextStack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL],
    });

    const nestedStack: StackSnapshot = [
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      savepoint('a'),
      BOUNDARY_SYMBOL,
      savepoint('b'),
    ];
    const nestedR6 = stepTransition(
      { state: NORMAL_STATE, stack: nestedStack },
      inputStep({ kind: 'ROLLBACK', id: 'a' }),
    );
    if (nestedR6.kind !== 'INPUT_STEP') {
      throw new Error('Expected nested R6');
    }
    const nestedR9 = stepTransition(
      { state: nestedR6.nextState, stack: nestedR6.nextStack },
      { kind: 'EPSILON' },
    );
    if (nestedR9.kind !== 'EPSILON_STEP') {
      throw new Error('Expected nested R9');
    }
    const nestedR12 = stepTransition(
      { state: nestedR9.nextState, stack: nestedR9.nextStack },
      { kind: 'EPSILON' },
    );
    expect(nestedR12).toMatchObject({
      kind: 'REJECT_STEP',
      rule: 'R12',
      nextState: REJECT_STATE,
      nextStack: [
        BOTTOM_SYMBOL,
        BOUNDARY_SYMBOL,
        savepoint('a'),
        BOUNDARY_SYMBOL,
      ],
    });
  });

  it('satisfies finite determinism, mutual exclusion, stack invariants, and full 15-rule coverage across all 1,512 combinations', () => {
    const tops = legalTopStacks();
    expect(ALL_STATES.length).toBe(FORMAL_STATE_COUNT);
    expect(tops.length).toBe(7);
    expect(ALL_INPUT_SYMBOLS.length).toBe(17);
    expect(ALL_STEP_INPUTS.length).toBe(18);

    const observedRules = new Set<RuleId>();
    let evaluatedCount = 0;

    for (const state of ALL_STATES) {
      for (const stack of tops) {
        let enabledInputs = 0;
        let enabledEpsilons = 0;

        for (const stepInput of ALL_STEP_INPUTS) {
          evaluatedCount += 1;
          const snapshotBefore = [...stack];
          const first = stepTransition({ state, stack }, stepInput);
          const second = stepTransition({ state, stack }, stepInput);

          expect(first).toEqual(second);
          expect(stack).toEqual(snapshotBefore);

          if (first.kind === 'DISABLED') {
            continue;
          }

          observedRules.add(first.rule);
          expect(Object.is(stack, first.nextStack)).toBe(false);
          expect(first.nextStack[0]).toEqual(BOTTOM_SYMBOL);
          expect(
            first.nextStack.filter((s) => s.kind === 'BOTTOM').length,
          ).toBe(1);

          if (stepInput.kind === 'EPSILON') {
            enabledEpsilons += 1;
            expect(first.consumedInput).toBe(false);
          } else {
            enabledInputs += 1;
            expect(first.consumedInput).toBe(true);
          }
        }

        if (state.kind === 'NORMAL' || state.kind === 'REJECT') {
          expect(enabledInputs).toBe(ALL_INPUT_SYMBOLS.length);
          expect(enabledEpsilons).toBe(0);
        } else {
          expect(enabledInputs).toBe(0);
          expect(enabledEpsilons).toBe(1);
        }
      }
    }

    expect(evaluatedCount).toBe(1512);
    expect([...observedRules].sort()).toEqual([...RULE_IDS].sort());
  });

  it('rejects malformed runtime stacks in stepTransition even for disabled moves', () => {
    const malformed = [] as unknown as StackSnapshot;
    const duplicateBottom = [
      BOTTOM_SYMBOL,
      BOTTOM_SYMBOL,
    ] as readonly StackSymbol[] as unknown as StackSnapshot;

    expect(() =>
      stepTransition(
        { state: NORMAL_STATE, stack: malformed },
        { kind: 'EPSILON' },
      ),
    ).toThrow(/Z0|bottom/i);
    expect(() =>
      stepTransition(
        { state: REJECT_STATE, stack: duplicateBottom },
        inputStep({ kind: 'BEGIN' }),
      ),
    ).toThrow(/Z0|bottom/i);
  });

  it('freezes shared state/action singletons and does not alias search states in R9 or R11', () => {
    const disabled = stepTransition(
      { state: NORMAL_STATE, stack: createInitialStack() },
      { kind: 'EPSILON' },
    );
    expect(Object.isFrozen(disabled)).toBe(true);

    const r5 = stepTransition(
      { state: NORMAL_STATE, stack: createInitialStack() },
      inputStep({ kind: 'COMMIT' }),
    );
    if (r5.kind !== 'REJECT_STEP') {
      throw new Error('Expected R5');
    }
    expect(Object.isFrozen(r5.nextState)).toBe(true);
    expect(Object.isFrozen(r5.stackAction)).toBe(true);

    const r1 = stepTransition(
      { state: NORMAL_STATE, stack: createInitialStack() },
      inputStep({ kind: 'BEGIN' }),
    );
    if (r1.kind !== 'INPUT_STEP') {
      throw new Error('Expected R1');
    }
    expect(Object.isFrozen(r1.nextState)).toBe(true);

    const rollbackState: AutomatonState = { kind: 'ROLLBACK_SEARCH', id: 'a' };
    const r9 = stepTransition(
      {
        state: rollbackState,
        stack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint('a'), savepoint('b')],
      },
      { kind: 'EPSILON' },
    );
    if (r9.kind !== 'EPSILON_STEP') {
      throw new Error('Expected R9');
    }
    expect(Object.is(rollbackState, r9.nextState)).toBe(false);

    const releaseState: AutomatonState = { kind: 'RELEASE_SEARCH', id: 'a' };
    const r11 = stepTransition(
      {
        state: releaseState,
        stack: [BOTTOM_SYMBOL, BOUNDARY_SYMBOL, savepoint('a'), savepoint('b')],
      },
      { kind: 'EPSILON' },
    );
    if (r11.kind !== 'EPSILON_STEP') {
      throw new Error('Expected R11');
    }
    expect(Object.is(releaseState, r11.nextState)).toBe(false);
  });

  it('keeps stack.ts and transitions.ts 100% pure with zero UI, DOM, timer, or network references', () => {
    const engineSources = import.meta.glob<string>(
      ['./stack.ts', './transitions.ts'],
      {
        query: '?raw',
        import: 'default',
        eager: true,
      },
    );
    const forbidden =
      /\b(react|zustand|monaco|gsap|window|document|fetch|setInterval|setTimeout)\b/i;

    expect(Object.keys(engineSources).sort()).toEqual([
      './stack.ts',
      './transitions.ts',
    ]);

    for (const source of Object.values(engineSources)) {
      expect(source.length).toBeGreaterThan(0);
      expect(source).not.toMatch(forbidden);
    }
  });
});

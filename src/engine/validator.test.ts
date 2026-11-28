import { describe, expect, it } from 'vitest';
import {
  CRITICAL_GOLDEN_TRACES,
  CRITICAL_TRACE_FIXTURE_IDS,
  GOLDEN_FIXTURES,
} from '../test/fixtures/golden.ts';
import { PARSER_FIXTURES } from '../test/fixtures/parser.ts';
import {
  BOTTOM_SYMBOL,
  BOUNDARY_SYMBOL,
  FORMAL_STATE_COUNT,
  MAX_OPERATIONS_LIMIT,
  RULE_IDS,
  SAVEPOINT_IDS,
  cloneStack,
  createEpsilonTransitionEvent,
  createInitialStack,
  createInputTransitionEvent,
  formatDiagnostic,
  freezeStackSnapshot,
  isSavepointId,
  popSymbol,
  pushSymbol,
  stepTransition,
  tokenize,
  topSymbol,
  validate,
} from './index.ts';
import type {
  Operation,
  RuleId,
  SavepointId,
  StepTransitionFn,
  TransitionEvent,
} from './index.ts';
import { runValidation } from './validator.ts';

function assertDeepFrozenEvent(event: TransitionEvent): void {
  expect(Object.isFrozen(event)).toBe(true);
  expect(Object.isFrozen(event.beforeState)).toBe(true);
  expect(Object.isFrozen(event.afterState)).toBe(true);
  expect(Object.isFrozen(event.beforeStack)).toBe(true);
  expect(Object.isFrozen(event.afterStack)).toBe(true);

  if (event.input !== null) {
    expect(Object.isFrozen(event.input)).toBe(true);
  }
  for (const symbol of event.beforeStack) {
    expect(Object.isFrozen(symbol)).toBe(true);
  }
  for (const symbol of event.afterStack) {
    expect(Object.isFrozen(symbol)).toBe(true);
  }
}

function makeRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state;
  };
}

function generateOperations(seed: number, length: number): Operation[] {
  const nextRand = makeRng(seed);
  const operations: Operation[] = [];

  for (let i = 0; i < length; i += 1) {
    const choice = nextRand() % 5;
    const idIndex = nextRand() % SAVEPOINT_IDS.length;
    const id: SavepointId = SAVEPOINT_IDS[idIndex] ?? 'a';
    const line = i + 1;

    switch (choice) {
      case 0:
        operations.push({ kind: 'BEGIN', line, index: i, raw: 'BEGIN' });
        break;
      case 1:
        operations.push({ kind: 'COMMIT', line, index: i, raw: 'COMMIT' });
        break;
      case 2:
        operations.push({
          kind: 'SAVE',
          id,
          line,
          index: i,
          raw: `SAVE(${id})`,
        });
        break;
      case 3:
        operations.push({
          kind: 'ROLLBACK',
          id,
          line,
          index: i,
          raw: `ROLLBACK(${id})`,
        });
        break;
      case 4:
        operations.push({
          kind: 'RELEASE',
          id,
          line,
          index: i,
          raw: `RELEASE(${id})`,
        });
        break;
    }
  }

  return operations;
}

describe('DPDA full validator integration (T05)', () => {
  it('passes all G01–G21 golden fixtures and exact G01, G08, G09, G11, G12 traces', () => {
    for (const fixture of GOLDEN_FIXTURES) {
      const parsed = tokenize(fixture.source);
      expect(parsed.ok, `${fixture.id} must tokenize`).toBe(true);
      if (!parsed.ok) continue;

      const result = validate(parsed.operations);

      expect(result.status, fixture.id).toBe(fixture.expectedStatus);
      expect(result.closure, fixture.id).toBe(fixture.expectedClosure);
      expect(result.finalState, fixture.id).toEqual(fixture.expectedFinalState);
      expect(result.finalStack, fixture.id).toEqual(fixture.expectedFinalStack);
      expect(result.processedInputCount, fixture.id).toBe(
        fixture.expectedProcessedInputCount,
      );
      expect(result.rejection, fixture.id).toEqual(fixture.expectedRejection);
      expect(
        result.events.map((event) => event.rule),
        fixture.id,
      ).toEqual(fixture.expectedRuleSequence);

      if (fixture.expectedTrace !== undefined) {
        expect(result.events, `${fixture.id} exact trace`).toEqual(
          fixture.expectedTrace,
        );
      }
    }

    for (const criticalId of CRITICAL_TRACE_FIXTURE_IDS) {
      const fixture = GOLDEN_FIXTURES.find((item) => item.id === criticalId);
      expect(fixture).toBeDefined();
      if (!fixture) continue;

      const parsed = tokenize(fixture.source);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) continue;

      const result = validate(parsed.operations);
      expect(result.events).toEqual(CRITICAL_GOLDEN_TRACES[criticalId]);
    }
  });

  it('passes all P01–P08 parser fixtures through the public engine barrel', () => {
    for (const fixture of PARSER_FIXTURES) {
      const parsed = tokenize(fixture.source);
      expect(parsed.ok, fixture.id).toBe(fixture.expectedOk);

      if (fixture.expectedOk && parsed.ok) {
        expect(parsed.operations, fixture.id).toEqual(
          fixture.expectedOperations,
        );
      } else if (!fixture.expectedOk && !parsed.ok) {
        expect(parsed.diagnostics.length, fixture.id).toBe(
          fixture.expectedDiagnostics.length,
        );
        for (let i = 0; i < fixture.expectedDiagnostics.length; i += 1) {
          expect(parsed.diagnostics[i], fixture.id).toMatchObject(
            fixture.expectedDiagnostics[i] ?? {},
          );
        }
      }
    }
  });

  it('resolves duplicate savepoints deeper in stack and supports repeated rollbacks', () => {
    const duplicateSource = [
      'BEGIN',
      'SAVE(a)',
      'SAVE(b)',
      'SAVE(a)',
      'SAVE(c)',
      'ROLLBACK(a)',
    ].join('\n');
    const dupParsed = tokenize(duplicateSource);
    expect(dupParsed.ok).toBe(true);
    if (!dupParsed.ok) return;

    const dupRollback = validate(dupParsed.operations);
    expect(dupRollback.status).toBe('ACCEPTED');
    expect(dupRollback.closure).toBe('OPEN_SCOPES');
    expect(dupRollback.finalStack).toEqual([
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'SAVEPOINT', id: 'b' },
      { kind: 'SAVEPOINT', id: 'a' },
    ]);

    const duplicateReleaseSource = [
      'BEGIN',
      'SAVE(a)',
      'SAVE(b)',
      'SAVE(a)',
      'SAVE(c)',
      'RELEASE(a)',
    ].join('\n');
    const relParsed = tokenize(duplicateReleaseSource);
    expect(relParsed.ok).toBe(true);
    if (!relParsed.ok) return;

    const dupRelease = validate(relParsed.operations);
    expect(dupRelease.status).toBe('ACCEPTED');
    expect(dupRelease.closure).toBe('OPEN_SCOPES');
    expect(dupRelease.finalStack).toEqual([
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'SAVEPOINT', id: 'b' },
    ]);

    const repeatedRollbackSource = [
      'BEGIN',
      'SAVE(a)',
      'SAVE(b)',
      'ROLLBACK(a)',
      'SAVE(c)',
      'ROLLBACK(a)',
      'RELEASE(a)',
      'COMMIT',
    ].join('\n');
    const repParsed = tokenize(repeatedRollbackSource);
    expect(repParsed.ok).toBe(true);
    if (!repParsed.ok) return;

    const repeatedResult = validate(repParsed.operations);
    expect(repeatedResult.status).toBe('ACCEPTED');
    expect(repeatedResult.closure).toBe('CLOSED');
    expect(repeatedResult.finalStack).toEqual([BOTTOM_SYMBOL]);
  });

  it('halts immediately on terminal rejection without processing trailing input or emitting R14', () => {
    const directReject = tokenize('BEGIN\nSAVE(a)\nCOMMIT\nBEGIN\nCOMMIT');
    expect(directReject.ok).toBe(true);
    if (!directReject.ok) return;

    const directResult = validate(directReject.operations);
    expect(directResult.status).toBe('REJECTED');
    expect(directResult.processedInputCount).toBe(3);
    expect(directResult.rejection).toEqual({
      rule: 'R4',
      line: 3,
      code: 'OPEN_SAVEPOINT_BLOCKS_COMMIT',
    });
    expect(directResult.events).toHaveLength(3);
    expect(directResult.finalStack).toEqual([
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
    ]);

    const searchReject = tokenize('BEGIN\nSAVE(a)\nROLLBACK(b)\nCOMMIT\nBEGIN');
    expect(searchReject.ok).toBe(true);
    if (!searchReject.ok) return;

    const searchResult = validate(searchReject.operations);
    expect(searchResult.status).toBe('REJECTED');
    expect(searchResult.processedInputCount).toBe(3);
    expect(searchResult.rejection).toEqual({
      rule: 'R12',
      line: 3,
      code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
    });
    expect(searchResult.events.map((event) => event.rule)).toEqual([
      'R1',
      'R2a',
      'R6',
      'R9',
      'R12',
    ]);
    expect(searchResult.finalStack).toEqual([BOTTOM_SYMBOL, BOUNDARY_SYMBOL]);
  });

  it('attributes CRLF and blank-line-separated rejections to exact physical lines and formats diagnostics', () => {
    const source = ['', 'BEGIN', '', '  SAVE(a)  ', '', 'RELEASE(b)'].join(
      '\r\n',
    );
    const parsed = tokenize(source);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const result = validate(parsed.operations);
    expect(result.status).toBe('REJECTED');
    if (result.status !== 'REJECTED') return;

    expect(result.rejection).toEqual({
      rule: 'R13',
      line: 6,
      code: 'RELEASE_TARGET_NOT_IN_SCOPE',
    });
    expect(
      result.events.slice(-3).map((event) => event.triggeringLine),
    ).toEqual([6, 6, 6]);

    const diagnostic = formatDiagnostic({
      code: result.rejection.code,
      line: result.rejection.line,
      rule: result.rejection.rule,
    });
    expect(diagnostic.origin).toBe('R13');
    expect(diagnostic.line).toBe(6);
    expect(diagnostic.message).toContain('Line 6 (R13)');
  });

  it('is deterministic and produces deeply immutable, unaliased snapshots across runs', () => {
    const parsed = tokenize('BEGIN\nSAVE(a)\nSAVE(b)\nROLLBACK(a)\nCOMMIT');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const mutableOps: Operation[] = parsed.operations.map((op) => ({ ...op }));
    const firstRun = validate(mutableOps);

    mutableOps.push({ kind: 'BEGIN', line: 99, index: 99, raw: 'BEGIN' });
    const firstOp = mutableOps[0];
    if (firstOp) {
      mutableOps[0] = { ...firstOp, line: 999 };
    }

    const parsedClean = tokenize(
      'BEGIN\nSAVE(a)\nSAVE(b)\nROLLBACK(a)\nCOMMIT',
    );
    expect(parsedClean.ok).toBe(true);
    if (!parsedClean.ok) return;

    const secondRun = validate(parsedClean.operations);
    expect(firstRun).toEqual(secondRun);
    expect(Object.is(firstRun, secondRun)).toBe(false);
    expect(Object.is(firstRun.events, secondRun.events)).toBe(false);
    expect(Object.is(firstRun.finalStack, secondRun.finalStack)).toBe(false);

    expect(Object.isFrozen(firstRun)).toBe(true);
    expect(Object.isFrozen(firstRun.events)).toBe(true);
    expect(Object.isFrozen(firstRun.finalStack)).toBe(true);
    expect(Object.isFrozen(firstRun.rejection)).toBe(true);
    expect(firstRun.events.length).toBeGreaterThan(0);

    for (const event of firstRun.events) {
      assertDeepFrozenEvent(event);
    }

    // Earlier snapshot stacks retain historical symbols even after subsequent pops.
    const beforeRollbackEvent = firstRun.events[3];
    const afterRollbackPopEvent = firstRun.events[4];
    expect(beforeRollbackEvent?.afterStack).toEqual([
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'SAVEPOINT', id: 'b' },
    ]);
    expect(afterRollbackPopEvent?.afterStack).toEqual([
      BOTTOM_SYMBOL,
      BOUNDARY_SYMBOL,
      { kind: 'SAVEPOINT', id: 'a' },
    ]);
  });

  it('preserves all formal §10.4 invariants across 200 deterministic well-formed sequences', () => {
    const allowedRules: ReadonlySet<RuleId> = new Set(
      RULE_IDS.filter((rule) => rule !== 'R14'),
    );

    for (let seed = 1; seed <= 200; seed += 1) {
      const ops = generateOperations(seed, seed % 26);
      const result = validate(ops);
      const rerun = validate(ops);
      expect(result).toEqual(rerun);

      let consumedInputs = 0;
      let activeTriggeringLine: number | null = null;

      for (let i = 0; i < result.events.length; i += 1) {
        const event = result.events[i];
        expect(event).toBeDefined();
        if (!event) continue;

        expect(allowedRules.has(event.rule)).toBe(true);
        expect(event.step).toBe(i + 1);
        expect(event.beforeStack[0]).toEqual(BOTTOM_SYMBOL);
        expect(event.afterStack[0]).toEqual(BOTTOM_SYMBOL);
        expect(
          event.beforeStack.filter((s) => s.kind === 'BOTTOM').length,
        ).toBe(1);
        expect(event.afterStack.filter((s) => s.kind === 'BOTTOM').length).toBe(
          1,
        );

        for (const sym of [...event.beforeStack, ...event.afterStack]) {
          if (sym.kind === 'SAVEPOINT') {
            expect(isSavepointId(sym.id)).toBe(true);
          }
        }

        if (i === 0) {
          expect(event.beforeState).toEqual({ kind: 'NORMAL' });
          expect(event.beforeStack).toEqual([BOTTOM_SYMBOL]);
        } else {
          const prev = result.events[i - 1];
          expect(prev).toBeDefined();
          if (prev) {
            expect(event.beforeState).toEqual(prev.afterState);
            expect(event.beforeStack).toEqual(prev.afterStack);
          }
        }

        if (event.consumedInput) {
          consumedInputs += 1;
          expect(event.input).not.toBeNull();
          expect(event.triggeringLine).toBe(event.input?.line);
          activeTriggeringLine = event.triggeringLine;
        } else {
          expect(event.input).toBeNull();
          expect(
            event.beforeState.kind === 'ROLLBACK_SEARCH' ||
              event.beforeState.kind === 'RELEASE_SEARCH',
          ).toBe(true);
          expect(event.triggeringLine).toBe(activeTriggeringLine);
        }
      }

      expect(result.processedInputCount).toBe(consumedInputs);
      expect(result.finalStack[0]).toEqual(BOTTOM_SYMBOL);

      if (result.status === 'ACCEPTED') {
        expect(result.finalState).toEqual({ kind: 'NORMAL' });
        expect(result.processedInputCount).toBe(ops.length);
        expect(result.rejection).toBeNull();
        expect(result.closure).toBe(
          result.finalStack.length === 1 ? 'CLOSED' : 'OPEN_SCOPES',
        );
      } else {
        expect(result.finalState).toEqual({ kind: 'REJECT' });
        expect(result.closure).toBeNull();
        expect(result.events.length).toBeGreaterThanOrEqual(1);
        expect(result.processedInputCount).toBeLessThanOrEqual(ops.length);
        const lastEvent = result.events[result.events.length - 1];
        expect(lastEvent?.rule).toBe(result.rejection.rule);
        expect(lastEvent?.triggeringLine).toBe(result.rejection.line);
        expect(lastEvent?.afterState).toEqual({ kind: 'REJECT' });
      }
    }
  });

  it('throws software errors when a transition function produces missing or invalid steps', () => {
    const singleBegin: readonly Operation[] = [
      { kind: 'BEGIN', line: 1, index: 0, raw: 'BEGIN' },
    ];
    const singleRollback: readonly Operation[] = [
      { kind: 'ROLLBACK', id: 'a', line: 1, index: 0, raw: 'ROLLBACK(a)' },
    ];

    const disabledInput: StepTransitionFn = () => ({ kind: 'DISABLED' });
    expect(() => runValidation(singleBegin, disabledInput)).toThrow(
      /software error/i,
    );

    const epsilonOnInput: StepTransitionFn = () => ({
      kind: 'EPSILON_STEP',
      rule: 'R8',
      consumedInput: false,
      nextState: { kind: 'NORMAL' },
      nextStack: createInitialStack(),
      stackAction: { kind: 'NONE' },
      explanationCode: 'ROLLBACK_RETAIN_TARGET',
    });
    expect(() => runValidation(singleBegin, epsilonOnInput)).toThrow(
      /software error/i,
    );

    const r14FromNormal: StepTransitionFn = () => ({
      kind: 'REJECT_STEP',
      rule: 'R14',
      consumedInput: true,
      nextState: { kind: 'REJECT' },
      nextStack: createInitialStack(),
      stackAction: { kind: 'NONE' },
      explanationCode: 'REJECT_ABSORB_INPUT',
    });
    expect(() => runValidation(singleBegin, r14FromNormal)).toThrow(
      /software error/i,
    );

    const searchRejectOnInput: StepTransitionFn = () => ({
      kind: 'REJECT_STEP',
      rule: 'R12',
      consumedInput: false,
      nextState: { kind: 'REJECT' },
      nextStack: createInitialStack(),
      stackAction: { kind: 'NONE' },
      explanationCode: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
    });
    expect(() => runValidation(singleBegin, searchRejectOnInput)).toThrow(
      /software error/i,
    );

    const disabledEpsilon: StepTransitionFn = (config, stepInput) =>
      stepInput.kind === 'INPUT'
        ? stepTransition(config, stepInput)
        : { kind: 'DISABLED' };
    expect(() => runValidation(singleRollback, disabledEpsilon)).toThrow(
      /software error/i,
    );

    const inputOnEpsilon: StepTransitionFn = (config, stepInput) =>
      stepInput.kind === 'INPUT'
        ? stepTransition(config, stepInput)
        : {
            kind: 'INPUT_STEP',
            rule: 'R1',
            consumedInput: true,
            nextState: { kind: 'NORMAL' },
            nextStack: createInitialStack(),
            stackAction: { kind: 'NONE' },
            explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
          };
    expect(() => runValidation(singleRollback, inputOnEpsilon)).toThrow(
      /software error/i,
    );

    const inputRejectOnEpsilon: StepTransitionFn = (config, stepInput) =>
      stepInput.kind === 'INPUT'
        ? stepTransition(config, stepInput)
        : {
            kind: 'REJECT_STEP',
            rule: 'R4',
            consumedInput: true,
            nextState: { kind: 'REJECT' },
            nextStack: createInitialStack(),
            stackAction: { kind: 'NONE' },
            explanationCode: 'OPEN_SAVEPOINT_BLOCKS_COMMIT',
          };
    expect(() => runValidation(singleRollback, inputRejectOnEpsilon)).toThrow(
      /software error/i,
    );

    const nonProgressingEpsilon: StepTransitionFn = (config, stepInput) =>
      stepInput.kind === 'INPUT'
        ? stepTransition(config, stepInput)
        : {
            kind: 'EPSILON_STEP',
            rule: 'R9',
            consumedInput: false,
            nextState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
            nextStack: config.stack,
            stackAction: { kind: 'NONE' },
            explanationCode: 'ROLLBACK_POP_NEWER_SAVEPOINT',
          };
    expect(() => runValidation(singleRollback, nonProgressingEpsilon)).toThrow(
      /software error/i,
    );
  });

  it('exports the full pure-TypeScript engine API from index.ts with zero UI/DOM/timer/network dependencies', () => {
    expect(SAVEPOINT_IDS).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(FORMAL_STATE_COUNT).toBe(12);
    expect(RULE_IDS).toHaveLength(15);
    expect(MAX_OPERATIONS_LIMIT).toBe(1000);
    expect(typeof isSavepointId).toBe('function');
    expect(typeof formatDiagnostic).toBe('function');
    expect(typeof cloneStack).toBe('function');
    expect(typeof createInitialStack).toBe('function');
    expect(typeof topSymbol).toBe('function');
    expect(typeof pushSymbol).toBe('function');
    expect(typeof popSymbol).toBe('function');
    expect(typeof freezeStackSnapshot).toBe('function');
    expect(typeof createInputTransitionEvent).toBe('function');
    expect(typeof createEpsilonTransitionEvent).toBe('function');
    expect(typeof stepTransition).toBe('function');
    expect(typeof tokenize).toBe('function');
    expect(typeof validate).toBe('function');

    const engineSources = import.meta.glob<string>(
      ['./trace.ts', './validator.ts', './index.ts'],
      {
        query: '?raw',
        import: 'default',
        eager: true,
      },
    );
    const forbidden =
      /\b(react|zustand|monaco|gsap|window|document|fetch|setInterval|setTimeout)\b/i;

    expect(Object.keys(engineSources).sort()).toEqual([
      './index.ts',
      './trace.ts',
      './validator.ts',
    ]);

    for (const source of Object.values(engineSources)) {
      expect(source.length).toBeGreaterThan(0);
      expect(source).not.toMatch(forbidden);
    }
  });
});

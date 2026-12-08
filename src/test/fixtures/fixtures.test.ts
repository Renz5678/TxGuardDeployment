import { describe, expect, it } from 'vitest';
import { RULE_IDS, isSavepointId } from '../../engine/config.ts';
import type {
  AutomatonState,
  RuleId,
  StackSnapshot,
  TransitionEvent,
} from '../../engine/types.ts';
import {
  CRITICAL_GOLDEN_TRACES,
  CRITICAL_TRACE_FIXTURE_IDS,
  GOLDEN_FIXTURES,
  GOLDEN_FIXTURE_BY_ID,
  GOLDEN_FIXTURE_IDS,
} from './golden.ts';
import {
  PARSER_FIXTURES,
  PARSER_FIXTURE_BY_ID,
  PARSER_FIXTURE_GROUPS,
  PARSER_FIXTURE_IDS,
} from './parser.ts';

function assertBottomToTopStackInvariant(stack: StackSnapshot): void {
  expect(stack.length).toBeGreaterThanOrEqual(1);
  expect(stack[0]).toEqual({ kind: 'BOTTOM' });

  for (const symbol of stack.slice(1)) {
    expect(symbol.kind === 'BOUNDARY' || symbol.kind === 'SAVEPOINT').toBe(
      true,
    );
    if (symbol.kind === 'SAVEPOINT') {
      expect(isSavepointId(symbol.id)).toBe(true);
    }
  }
}

function isSearchState(state: AutomatonState): boolean {
  return state.kind === 'ROLLBACK_SEARCH' || state.kind === 'RELEASE_SEARCH';
}

describe('T02 golden fixtures (G01–G21)', () => {
  it('defines all 21 golden fixtures with unique IDs in canonical order', () => {
    const ids = GOLDEN_FIXTURES.map((fixture) => fixture.id);
    expect(ids).toEqual(GOLDEN_FIXTURE_IDS);
    expect(new Set(ids).size).toBe(21);

    for (const id of GOLDEN_FIXTURE_IDS) {
      expect(GOLDEN_FIXTURE_BY_ID[id].id).toBe(id);
    }
  });

  it('maintains Z₀-anchored stack invariants, status consistency, and rejection rules across G01–G21', () => {
    for (const fixture of GOLDEN_FIXTURES) {
      assertBottomToTopStackInvariant(fixture.expectedFinalStack);

      if (fixture.expectedStatus === 'ACCEPTED') {
        expect(fixture.expectedFinalState).toEqual({ kind: 'NORMAL' });
        expect(fixture.expectedRejection).toBeNull();
        expect(fixture.expectedClosure).toBe(
          fixture.expectedFinalStack.length === 1 ? 'CLOSED' : 'OPEN_SCOPES',
        );
      } else {
        expect(fixture.expectedClosure).toBeNull();
        expect(fixture.expectedFinalState).toEqual({ kind: 'REJECT' });
        expect(fixture.expectedRejection).not.toBeNull();
        expect(fixture.expectedRuleSequence.at(-1)).toBe(
          fixture.expectedRejection.rule,
        );

        const lineCount = fixture.source.split('\n').length;
        expect(fixture.expectedRejection.line).toBeGreaterThanOrEqual(1);
        expect(fixture.expectedRejection.line).toBeLessThanOrEqual(lineCount);
      }
    }
  });

  it('covers every non-trap formal rule R1–R13 across G01–G21 (R14 is direct-step only)', () => {
    const coveredRules = new Set<RuleId>(
      GOLDEN_FIXTURES.flatMap((fixture) => fixture.expectedRuleSequence),
    );
    const expectedNormalRunRules = RULE_IDS.filter((rule) => rule !== 'R14');

    for (const rule of expectedNormalRunRules) {
      expect(coveredRules.has(rule)).toBe(true);
    }
    expect(coveredRules.has('R14')).toBe(false);
  });

  it('encodes key source §10.2 edge expectations for empty, duplicate, and partial-pop cases', () => {
    const g01 = GOLDEN_FIXTURE_BY_ID.G01;
    expect(g01.source).toBe('');
    expect(g01.expectedStatus).toBe('ACCEPTED');
    expect(g01.expectedClosure).toBe('CLOSED');
    expect(g01.expectedProcessedInputCount).toBe(0);
    expect(g01.expectedTrace).toEqual([]);

    const g11 = GOLDEN_FIXTURE_BY_ID.G11;
    expect(g11.expectedStatus).toBe('REJECTED');
    expect(g11.expectedFinalStack).toEqual([
      { kind: 'BOTTOM' },
      { kind: 'BOUNDARY' },
    ]);

    const g12 = GOLDEN_FIXTURE_BY_ID.G12;
    expect(g12.expectedStatus).toBe('REJECTED');
    expect(g12.expectedFinalStack).toEqual([
      { kind: 'BOTTOM' },
      { kind: 'BOUNDARY' },
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'BOUNDARY' },
    ]);

    const g14 = GOLDEN_FIXTURE_BY_ID.G14;
    expect(g14.expectedStatus).toBe('ACCEPTED');
    expect(g14.expectedClosure).toBe('OPEN_SCOPES');
    expect(g14.expectedFinalStack).toEqual([
      { kind: 'BOTTOM' },
      { kind: 'BOUNDARY' },
      { kind: 'SAVEPOINT', id: 'a' },
    ]);

    const g21 = GOLDEN_FIXTURE_BY_ID.G21;
    expect(g21.expectedStatus).toBe('ACCEPTED');
    expect(g21.expectedClosure).toBe('OPEN_SCOPES');
    expect(g21.expectedFinalStack).toEqual([
      { kind: 'BOTTOM' },
      { kind: 'BOUNDARY' },
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'SAVEPOINT', id: 'a' },
    ]);
  });

  it('provides complete, contiguous, state-chained critical traces for G08, G09, G11, and G12', () => {
    for (const id of CRITICAL_TRACE_FIXTURE_IDS) {
      const fixture = GOLDEN_FIXTURE_BY_ID[id];
      const trace: readonly TransitionEvent[] = CRITICAL_GOLDEN_TRACES[id];

      expect(fixture.expectedTrace).toEqual(trace);
      expect(trace.length).toBeGreaterThan(0);
      expect(trace.map((event) => event.rule)).toEqual(
        fixture.expectedRuleSequence,
      );

      const first = trace[0];
      const last = trace.at(-1);
      expect(first).toBeDefined();
      expect(last).toBeDefined();
      if (!first || !last) return;

      expect(first.beforeState).toEqual({ kind: 'NORMAL' });
      expect(first.beforeStack).toEqual([{ kind: 'BOTTOM' }]);
      expect(last.afterState).toEqual(fixture.expectedFinalState);
      expect(last.afterStack).toEqual(fixture.expectedFinalStack);

      let consumedInputs = 0;
      for (let i = 0; i < trace.length; i += 1) {
        const event = trace[i];
        expect(event).toBeDefined();
        if (!event) return;

        expect(event.step).toBe(i + 1);
        assertBottomToTopStackInvariant(event.beforeStack);
        assertBottomToTopStackInvariant(event.afterStack);

        if (event.consumedInput) {
          consumedInputs += 1;
          expect(event.input).not.toBeNull();
          expect(event.triggeringLine).toBe(event.input?.line);
        } else {
          expect(event.input).toBeNull();
          expect(isSearchState(event.beforeState)).toBe(true);
        }

        if (i > 0) {
          const previous = trace[i - 1];
          expect(previous).toBeDefined();
          if (!previous) return;
          expect(event.beforeState).toEqual(previous.afterState);
          expect(event.beforeStack).toEqual(previous.afterStack);
        }
      }

      expect(consumedInputs).toBe(fixture.expectedProcessedInputCount);
    }

    expect(CRITICAL_GOLDEN_TRACES.G08.map((e) => e.rule)).toEqual([
      'R1',
      'R2a',
      'R2a',
      'R6',
      'R9',
      'R8',
      'R7',
      'R10',
      'R3',
    ]);
    expect(CRITICAL_GOLDEN_TRACES.G09.map((e) => e.rule)).toEqual([
      'R1',
      'R2a',
      'R2a',
      'R7',
      'R11',
      'R10',
      'R3',
    ]);
    expect(CRITICAL_GOLDEN_TRACES.G11.map((e) => e.rule)).toEqual([
      'R1',
      'R2a',
      'R6',
      'R9',
      'R12',
    ]);
    expect(CRITICAL_GOLDEN_TRACES.G12.map((e) => e.rule)).toEqual([
      'R1',
      'R2a',
      'R1',
      'R2a',
      'R6',
      'R9',
      'R12',
    ]);
  });
});

describe('T02 parser fixtures (P01–P08)', () => {
  it('defines all 8 parser fixture groups with unique IDs and split P08 cases', () => {
    const ids = PARSER_FIXTURES.map((fixture) => fixture.id);
    expect(ids).toEqual(PARSER_FIXTURE_IDS);
    expect(new Set(ids).size).toBe(PARSER_FIXTURE_IDS.length);

    const groups = new Set(PARSER_FIXTURES.map((fixture) => fixture.groupId));
    expect([...groups]).toEqual([...PARSER_FIXTURE_GROUPS]);

    for (const id of PARSER_FIXTURE_IDS) {
      expect(PARSER_FIXTURE_BY_ID[id].id).toBe(id);
    }

    const p08Fixtures = PARSER_FIXTURES.filter(
      (fixture) => fixture.groupId === 'P08',
    );
    expect(p08Fixtures).toHaveLength(2);
    expect(p08Fixtures.map((fixture) => fixture.source)).toEqual([
      'begin',
      'SAVE(A)',
    ]);
  });

  it('maintains valid/invalid parser fixture invariants, physical lines, and diagnostic coverage', () => {
    const diagnosticCodes = new Set<string>();

    for (const fixture of PARSER_FIXTURES) {
      if (fixture.expectedOk) {
        expect(fixture.expectedDiagnostics).toBeNull();
        expect(fixture.expectedOperations.length).toBeGreaterThan(0);
      } else {
        expect(fixture.expectedOperations).toBeNull();
        expect(fixture.expectedDiagnostics.length).toBeGreaterThanOrEqual(1);
        for (const diagnostic of fixture.expectedDiagnostics) {
          diagnosticCodes.add(diagnostic.code);
          expect(diagnostic.line).toBeGreaterThanOrEqual(1);
        }
      }
    }

    expect(diagnosticCodes).toEqual(
      new Set(['INVALID_STATEMENT_NOTATION', 'UNSUPPORTED_SAVEPOINT_ID']),
    );

    const p05 = PARSER_FIXTURE_BY_ID.P05;
    expect(p05.expectedOk).toBe(true);
    if (p05.expectedOk) {
      expect(p05.expectedOperations).toEqual([
        { kind: 'BEGIN', line: 1, index: 0, raw: ' BEGIN ' },
      ]);
    }

    const p06 = PARSER_FIXTURE_BY_ID.P06;
    expect(p06.expectedOk).toBe(true);
    if (p06.expectedOk) {
      expect(p06.expectedOperations).toEqual([
        { kind: 'BEGIN', line: 4, index: 0, raw: 'BEGIN' },
      ]);
    }

    const p07 = PARSER_FIXTURE_BY_ID.P07;
    expect(p07.expectedOk).toBe(false);
    if (!p07.expectedOk) {
      expect(p07.expectedDiagnostics[0]).toEqual({
        line: 2,
        raw: 'SAVEPOINT a',
        code: 'INVALID_STATEMENT_NOTATION',
      });
    }
  });
});

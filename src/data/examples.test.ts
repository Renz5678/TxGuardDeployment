import { describe, expect, it } from 'vitest';
import { tokenize, validate } from '../engine/index.ts';
import type { ExampleCategory } from '../stores/types.ts';
import {
  GOLDEN_FIXTURE_BY_ID,
  type GoldenFixtureId,
} from '../test/fixtures/golden.ts';
import { DEFAULT_EXAMPLE, EXAMPLES } from './examples.ts';

describe('T06 curated examples', () => {
  it('defines unique IDs, complete metadata, and all four example categories', () => {
    expect(EXAMPLES.length).toBeGreaterThanOrEqual(8);
    expect(DEFAULT_EXAMPLE).toBe(EXAMPLES[0]);

    const ids = new Set(EXAMPLES.map((example) => example.id));
    expect(ids.size).toBe(EXAMPLES.length);

    const categories = new Set<ExampleCategory>(
      EXAMPLES.map((example) => example.category),
    );
    expect(categories).toEqual(
      new Set<ExampleCategory>([
        'ACCEPTED_CLOSED',
        'ACCEPTED_OPEN',
        'REJECTED',
        'NESTED_BOUNDARY',
      ]),
    );

    for (const example of EXAMPLES) {
      expect(example.title.trim().length).toBeGreaterThan(0);
      expect(example.description.trim().length).toBeGreaterThan(0);
      expect(example.expectedSummary.trim().length).toBeGreaterThan(0);
    }
  });

  it('matches T02 golden fixtures (G01–G21) and real tokenize/validate verdicts', () => {
    for (const example of EXAMPLES) {
      const fixture = GOLDEN_FIXTURE_BY_ID[example.id as GoldenFixtureId];
      expect(fixture, `Missing T02 golden fixture ${example.id}`).toBeDefined();
      expect(example.source).toBe(fixture.source);

      const outcome = tokenize(example.source);
      expect(outcome.ok).toBe(true);
      if (!outcome.ok) {
        continue;
      }

      const result = validate(outcome.operations);
      expect(result.status).toBe(fixture.expectedStatus);
      expect(result.closure).toBe(fixture.expectedClosure);
      expect(result.finalState).toEqual(fixture.expectedFinalState);
      expect(result.finalStack).toEqual(fixture.expectedFinalStack);
      expect(result.processedInputCount).toBe(
        fixture.expectedProcessedInputCount,
      );
      expect(result.rejection).toEqual(fixture.expectedRejection);
      expect(result.events.map((event) => event.rule)).toEqual(
        fixture.expectedRuleSequence,
      );

      switch (example.category) {
        case 'ACCEPTED_CLOSED':
          expect(result.status).toBe('ACCEPTED');
          expect(result.closure).toBe('CLOSED');
          break;
        case 'ACCEPTED_OPEN':
          expect(result.status).toBe('ACCEPTED');
          expect(result.closure).toBe('OPEN_SCOPES');
          break;
        case 'REJECTED':
          expect(result.status).toBe('REJECTED');
          break;
        case 'NESTED_BOUNDARY': {
          const beginCount = outcome.operations.filter(
            (op) => op.kind === 'BEGIN',
          ).length;
          expect(beginCount).toBeGreaterThanOrEqual(2);
          break;
        }
      }
    }
  });
});

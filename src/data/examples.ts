/**
 * Curated transaction sequences aligned with source §10.2 (G01–G21).
 * Invariants: covers all four ExampleCategory groups without external JSON or Effect,
 * and exports EXAMPLES as a non-empty readonly tuple with DEFAULT_EXAMPLE first.
 */
import type { ExampleSequence } from '../stores/types.ts';

export const EXAMPLES: readonly [ExampleSequence, ...ExampleSequence[]] = [
  {
    id: 'G08',
    title: 'G08 · Rollback, release, and commit',
    category: 'ACCEPTED_CLOSED',
    description:
      'Pushes two savepoints, rolls back to S(a) via R6/R9/R8, releases S(a) via R7/R10, and commits cleanly.',
    source: [
      'BEGIN',
      'SAVE(a)',
      'SAVE(b)',
      'ROLLBACK(a)',
      'RELEASE(a)',
      'COMMIT',
    ].join('\n'),
    expectedSummary: 'ACCEPTED · CLOSED with final stack [Z₀].',
  },
  {
    id: 'G09',
    title: 'G09 · Release unwinds newer savepoint',
    category: 'ACCEPTED_CLOSED',
    description:
      'Releases S(a) while S(b) is on top, popping S(b) (R11) then S(a) (R10) before COMMIT (R3).',
    source: ['BEGIN', 'SAVE(a)', 'SAVE(b)', 'RELEASE(a)', 'COMMIT'].join('\n'),
    expectedSummary: 'ACCEPTED · CLOSED with final stack [Z₀].',
  },
  {
    id: 'G01',
    title: 'G01 · Empty sequence',
    category: 'ACCEPTED_CLOSED',
    description:
      'Zero-token input stays in accepting start state q₀ with bottom marker [Z₀].',
    source: '',
    expectedSummary: 'ACCEPTED · CLOSED with final stack [Z₀].',
  },
  {
    id: 'G15',
    title: 'G15 · Valid open scope prefix',
    category: 'ACCEPTED_OPEN',
    description:
      'Leaves one transaction boundary and one savepoint open; accepted in q₀ as a valid prefix.',
    source: ['BEGIN', 'SAVE(a)'].join('\n'),
    expectedSummary:
      'ACCEPTED · OPEN SCOPES with 1 open transaction and 1 open savepoint.',
  },
  {
    id: 'G14',
    title: 'G14 · Duplicate savepoint release',
    category: 'ACCEPTED_OPEN',
    description:
      'Pushes S(a) twice and releases only the nearest top S(a), keeping the older S(a) open.',
    source: ['BEGIN', 'SAVE(a)', 'SAVE(a)', 'RELEASE(a)'].join('\n'),
    expectedSummary: 'ACCEPTED · OPEN SCOPES with stack [Z₀, B, S(a)].',
  },
  {
    id: 'G06',
    title: 'G06 · Commit blocked by savepoint (R4)',
    category: 'REJECTED',
    description:
      'Attempts COMMIT while S(a) is still on top of the stack; TxGuard rejects under R4.',
    source: ['BEGIN', 'SAVE(a)', 'COMMIT'].join('\n'),
    expectedSummary: 'REJECTED at line 3 by R4 with stack [Z₀, B, S(a)].',
  },
  {
    id: 'G10',
    title: 'G10 · Rollback retains S(a), commit rejects (R4)',
    category: 'REJECTED',
    description:
      'Demonstrates R8 retention: ROLLBACK(a) keeps S(a) on the stack, so COMMIT rejects under R4.',
    source: ['BEGIN', 'SAVE(a)', 'ROLLBACK(a)', 'COMMIT'].join('\n'),
    expectedSummary: 'REJECTED at line 4 by R4 with stack [Z₀, B, S(a)].',
  },
  {
    id: 'G11',
    title: 'G11 · Missing rollback target partial pop (R12)',
    category: 'REJECTED',
    description:
      'Searches for S(b), pops S(a) via R9, hits B via R12, and leaves S(a) removed.',
    source: ['BEGIN', 'SAVE(a)', 'ROLLBACK(b)'].join('\n'),
    expectedSummary:
      'REJECTED at line 3 by R12 with partial-pop stack [Z₀, B].',
  },
  {
    id: 'G04',
    title: 'G04 · Savepoint without transaction (R2b)',
    category: 'REJECTED',
    description:
      'Attempts SAVE(a) directly on bottom marker Z₀ with no active transaction boundary.',
    source: 'SAVE(a)',
    expectedSummary: 'REJECTED at line 1 by R2b with stack [Z₀].',
  },
  {
    id: 'G12',
    title: 'G12 · Nested boundary blocks rollback (R12)',
    category: 'NESTED_BOUNDARY',
    description:
      'Enters an inner BEGIN scope, pops S(b) via R9, and rejects at inner boundary B via R12.',
    source: ['BEGIN', 'SAVE(a)', 'BEGIN', 'SAVE(b)', 'ROLLBACK(a)'].join('\n'),
    expectedSummary: 'REJECTED at line 5 by R12 with stack [Z₀, B, S(a), B].',
  },
  {
    id: 'G13',
    title: 'G13 · Nested BEGIN and COMMIT',
    category: 'NESTED_BOUNDARY',
    description:
      'Opens two nested transaction boundaries and closes both cleanly in LIFO order.',
    source: ['BEGIN', 'BEGIN', 'COMMIT', 'COMMIT'].join('\n'),
    expectedSummary: 'ACCEPTED · CLOSED with final stack [Z₀].',
  },
  {
    id: 'G18',
    title: 'G18 · Inner commit keeps outer savepoint',
    category: 'NESTED_BOUNDARY',
    description:
      'Closes the inner BEGIN/COMMIT scope while leaving the outer scope and S(a) open.',
    source: ['BEGIN', 'SAVE(a)', 'BEGIN', 'COMMIT'].join('\n'),
    expectedSummary: 'ACCEPTED · OPEN SCOPES with stack [Z₀, B, S(a)].',
  },
];

export const DEFAULT_EXAMPLE: ExampleSequence = EXAMPLES[0];

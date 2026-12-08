/**
 * Independent parser test corpus (P01–P08) transcribed from
 * TxGuard_Studio_Source_of_Truth_Audited.md §10.2 and §4.
 *
 * Invariants:
 * - P08 is split into two separate single-line inputs (P08a: 'begin', P08b: 'SAVE(A)')
 *   rather than the combined prose phrase 'begin or SAVE(A)'.
 * - Any malformed line rejects the whole parse with zero partial operations.
 */
import type { Operation, ParseDiagnosticCode } from '../../engine/types.ts';

export const PARSER_FIXTURE_GROUPS = [
  'P01',
  'P02',
  'P03',
  'P04',
  'P05',
  'P06',
  'P07',
  'P08',
] as const;

export type ParserFixtureGroupId = (typeof PARSER_FIXTURE_GROUPS)[number];

export const PARSER_FIXTURE_IDS = [
  'P01',
  'P02',
  'P03',
  'P04',
  'P05',
  'P06',
  'P07',
  'P08a',
  'P08b',
] as const;

export type ParserFixtureId = (typeof PARSER_FIXTURE_IDS)[number];

export type ExpectedParseDiagnostic = {
  readonly line: number;
  readonly raw: string;
  readonly code: ParseDiagnosticCode;
};

type ParserFixtureBase = {
  readonly id: ParserFixtureId;
  readonly groupId: ParserFixtureGroupId;
  readonly source: string;
  readonly description: string;
};

export type ValidParserFixture = ParserFixtureBase & {
  readonly expectedOk: true;
  readonly expectedOperations: readonly Operation[];
  readonly expectedDiagnostics: null;
};

export type InvalidParserFixture = ParserFixtureBase & {
  readonly expectedOk: false;
  readonly expectedOperations: null;
  readonly expectedDiagnostics: readonly [
    ExpectedParseDiagnostic,
    ...ExpectedParseDiagnostic[],
  ];
};

export type ParserFixture = ValidParserFixture | InvalidParserFixture;

export const PARSER_FIXTURES: readonly ParserFixture[] = [
  {
    id: 'P01',
    groupId: 'P01',
    source: 'SAVEPOINT a',
    description:
      'SQL-style SAVEPOINT statement is rejected as invalid notation',
    expectedOk: false,
    expectedOperations: null,
    expectedDiagnostics: [
      {
        line: 1,
        raw: 'SAVEPOINT a',
        code: 'INVALID_STATEMENT_NOTATION',
      },
    ],
  },
  {
    id: 'P02',
    groupId: 'P02',
    source: 'SAVE(z)',
    description: 'Identifier outside ID = {a,b,c,d,e} reports unsupported ID',
    expectedOk: false,
    expectedOperations: null,
    expectedDiagnostics: [
      {
        line: 1,
        raw: 'SAVE(z)',
        code: 'UNSUPPORTED_SAVEPOINT_ID',
      },
    ],
  },
  {
    id: 'P03',
    groupId: 'P03',
    source: 'COMMIT;',
    description: 'Trailing semicolon is rejected as non-canonical notation',
    expectedOk: false,
    expectedOperations: null,
    expectedDiagnostics: [
      {
        line: 1,
        raw: 'COMMIT;',
        code: 'INVALID_STATEMENT_NOTATION',
      },
    ],
  },
  {
    id: 'P04',
    groupId: 'P04',
    source: 'SAVE()',
    description: 'Missing savepoint identifier is rejected as invalid notation',
    expectedOk: false,
    expectedOperations: null,
    expectedDiagnostics: [
      {
        line: 1,
        raw: 'SAVE()',
        code: 'INVALID_STATEMENT_NOTATION',
      },
    ],
  },
  {
    id: 'P05',
    groupId: 'P05',
    source: ' BEGIN ',
    description:
      'Surrounding horizontal whitespace is trimmed while retaining raw line and line 1',
    expectedOk: true,
    expectedOperations: [{ kind: 'BEGIN', line: 1, index: 0, raw: ' BEGIN ' }],
    expectedDiagnostics: null,
  },
  {
    id: 'P06',
    groupId: 'P06',
    source: '\n\n\nBEGIN',
    description:
      'Multiple leading blank lines are skipped while preserving physical line 4',
    expectedOk: true,
    expectedOperations: [{ kind: 'BEGIN', line: 4, index: 0, raw: 'BEGIN' }],
    expectedDiagnostics: null,
  },
  {
    id: 'P07',
    groupId: 'P07',
    source: 'BEGIN\nSAVEPOINT a',
    description:
      'Malformed line after valid BEGIN fails the entire parse with zero partial operations',
    expectedOk: false,
    expectedOperations: null,
    expectedDiagnostics: [
      {
        line: 2,
        raw: 'SAVEPOINT a',
        code: 'INVALID_STATEMENT_NOTATION',
      },
    ],
  },
  {
    id: 'P08a',
    groupId: 'P08',
    source: 'begin',
    description: 'Lowercase command keyword fails strict case-sensitive match',
    expectedOk: false,
    expectedOperations: null,
    expectedDiagnostics: [
      {
        line: 1,
        raw: 'begin',
        code: 'INVALID_STATEMENT_NOTATION',
      },
    ],
  },
  {
    id: 'P08b',
    groupId: 'P08',
    source: 'SAVE(A)',
    description:
      'Uppercase savepoint identifier fails strict lowercase ID = {a,b,c,d,e} match',
    expectedOk: false,
    expectedOperations: null,
    expectedDiagnostics: [
      {
        line: 1,
        raw: 'SAVE(A)',
        code: 'UNSUPPORTED_SAVEPOINT_ID',
      },
    ],
  },
];

export const PARSER_FIXTURE_BY_ID: Readonly<
  Record<ParserFixtureId, ParserFixture>
> = Object.fromEntries(
  PARSER_FIXTURES.map((fixture) => [fixture.id, fixture]),
) as Readonly<Record<ParserFixtureId, ParserFixture>>;

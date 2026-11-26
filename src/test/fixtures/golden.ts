/**
 * Independent golden test corpus (G01–G21) transcribed from
 * TxGuard_Studio_Source_of_Truth_Audited.md §10.2 and §3.2.
 *
 * Invariants:
 * - Stack arrays are ordered bottom-to-top: Z₀ stays at index 0 and the top is rightmost.
 * - Normal validation stops at the first rejection; R14 is tested directly on δ, not here.
 * - Critical traces (G08, G09, G11, G12) record every input and forced ε transition.
 */
import type {
  BottomStackSymbol,
  BoundaryStackSymbol,
  NormalState,
  RejectState,
  RejectionInfo,
  ReleaseSearchState,
  RollbackSearchState,
  RuleId,
  SavepointId,
  SavepointStackSymbol,
  StackFrameSymbol,
  StackSnapshot,
  TransitionEvent,
} from '../../engine/types.ts';

export const GOLDEN_FIXTURE_IDS = [
  'G01',
  'G02',
  'G03',
  'G04',
  'G05',
  'G06',
  'G07',
  'G08',
  'G09',
  'G10',
  'G11',
  'G12',
  'G13',
  'G14',
  'G15',
  'G16',
  'G17',
  'G18',
  'G19',
  'G20',
  'G21',
] as const;

export type GoldenFixtureId = (typeof GOLDEN_FIXTURE_IDS)[number];

export const CRITICAL_TRACE_FIXTURE_IDS = ['G08', 'G09', 'G11', 'G12'] as const;

export type CriticalTraceFixtureId =
  (typeof CRITICAL_TRACE_FIXTURE_IDS)[number];

type GoldenFixtureBase = {
  readonly id: GoldenFixtureId;
  readonly source: string;
  readonly observation: string;
  readonly expectedFinalStack: StackSnapshot;
  readonly expectedProcessedInputCount: number;
  readonly expectedRuleSequence: readonly RuleId[];
  readonly expectedTrace?: readonly TransitionEvent[];
};

export type AcceptedGoldenFixture = GoldenFixtureBase & {
  readonly expectedStatus: 'ACCEPTED';
  readonly expectedClosure: 'CLOSED' | 'OPEN_SCOPES';
  readonly expectedFinalState: NormalState;
  readonly expectedRejection: null;
};

export type RejectedGoldenFixture = GoldenFixtureBase & {
  readonly expectedStatus: 'REJECTED';
  readonly expectedClosure: null;
  readonly expectedFinalState: RejectState;
  readonly expectedRejection: RejectionInfo;
};

export type GoldenFixture = AcceptedGoldenFixture | RejectedGoldenFixture;

const Z0: BottomStackSymbol = { kind: 'BOTTOM' };
const B: BoundaryStackSymbol = { kind: 'BOUNDARY' };
const Q0: NormalState = { kind: 'NORMAL' };
const Q_REJECT: RejectState = { kind: 'REJECT' };

function sp(id: SavepointId): SavepointStackSymbol {
  return { kind: 'SAVEPOINT', id };
}

function stack(...frames: readonly StackFrameSymbol[]): StackSnapshot {
  return [Z0, ...frames];
}

function qRB(id: SavepointId): RollbackSearchState {
  return { kind: 'ROLLBACK_SEARCH', id };
}

function qRL(id: SavepointId): ReleaseSearchState {
  return { kind: 'RELEASE_SEARCH', id };
}

const G08_TRACE: readonly TransitionEvent[] = [
  {
    step: 1,
    rule: 'R1',
    input: { kind: 'BEGIN', line: 1, index: 0, raw: 'BEGIN' },
    consumedInput: true,
    triggeringLine: 1,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(),
    afterStack: stack(B),
    explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
  },
  {
    step: 2,
    rule: 'R2a',
    input: { kind: 'SAVE', id: 'a', line: 2, index: 1, raw: 'SAVE(a)' },
    consumedInput: true,
    triggeringLine: 2,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B),
    afterStack: stack(B, sp('a')),
    explanationCode: 'PUSH_SAVEPOINT',
  },
  {
    step: 3,
    rule: 'R2a',
    input: { kind: 'SAVE', id: 'b', line: 3, index: 2, raw: 'SAVE(b)' },
    consumedInput: true,
    triggeringLine: 3,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B, sp('a')),
    afterStack: stack(B, sp('a'), sp('b')),
    explanationCode: 'PUSH_SAVEPOINT',
  },
  {
    step: 4,
    rule: 'R6',
    input: {
      kind: 'ROLLBACK',
      id: 'a',
      line: 4,
      index: 3,
      raw: 'ROLLBACK(a)',
    },
    consumedInput: true,
    triggeringLine: 4,
    beforeState: Q0,
    afterState: qRB('a'),
    beforeStack: stack(B, sp('a'), sp('b')),
    afterStack: stack(B, sp('a'), sp('b')),
    explanationCode: 'ENTER_ROLLBACK_SEARCH',
  },
  {
    step: 5,
    rule: 'R9',
    input: null,
    consumedInput: false,
    triggeringLine: 4,
    beforeState: qRB('a'),
    afterState: qRB('a'),
    beforeStack: stack(B, sp('a'), sp('b')),
    afterStack: stack(B, sp('a')),
    explanationCode: 'ROLLBACK_POP_NEWER_SAVEPOINT',
  },
  {
    step: 6,
    rule: 'R8',
    input: null,
    consumedInput: false,
    triggeringLine: 4,
    beforeState: qRB('a'),
    afterState: Q0,
    beforeStack: stack(B, sp('a')),
    afterStack: stack(B, sp('a')),
    explanationCode: 'ROLLBACK_RETAIN_TARGET',
  },
  {
    step: 7,
    rule: 'R7',
    input: { kind: 'RELEASE', id: 'a', line: 5, index: 4, raw: 'RELEASE(a)' },
    consumedInput: true,
    triggeringLine: 5,
    beforeState: Q0,
    afterState: qRL('a'),
    beforeStack: stack(B, sp('a')),
    afterStack: stack(B, sp('a')),
    explanationCode: 'ENTER_RELEASE_SEARCH',
  },
  {
    step: 8,
    rule: 'R10',
    input: null,
    consumedInput: false,
    triggeringLine: 5,
    beforeState: qRL('a'),
    afterState: Q0,
    beforeStack: stack(B, sp('a')),
    afterStack: stack(B),
    explanationCode: 'RELEASE_POP_TARGET',
  },
  {
    step: 9,
    rule: 'R3',
    input: { kind: 'COMMIT', line: 6, index: 5, raw: 'COMMIT' },
    consumedInput: true,
    triggeringLine: 6,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B),
    afterStack: stack(),
    explanationCode: 'COMMIT_POP_BOUNDARY',
  },
];

const G09_TRACE: readonly TransitionEvent[] = [
  {
    step: 1,
    rule: 'R1',
    input: { kind: 'BEGIN', line: 1, index: 0, raw: 'BEGIN' },
    consumedInput: true,
    triggeringLine: 1,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(),
    afterStack: stack(B),
    explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
  },
  {
    step: 2,
    rule: 'R2a',
    input: { kind: 'SAVE', id: 'a', line: 2, index: 1, raw: 'SAVE(a)' },
    consumedInput: true,
    triggeringLine: 2,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B),
    afterStack: stack(B, sp('a')),
    explanationCode: 'PUSH_SAVEPOINT',
  },
  {
    step: 3,
    rule: 'R2a',
    input: { kind: 'SAVE', id: 'b', line: 3, index: 2, raw: 'SAVE(b)' },
    consumedInput: true,
    triggeringLine: 3,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B, sp('a')),
    afterStack: stack(B, sp('a'), sp('b')),
    explanationCode: 'PUSH_SAVEPOINT',
  },
  {
    step: 4,
    rule: 'R7',
    input: { kind: 'RELEASE', id: 'a', line: 4, index: 3, raw: 'RELEASE(a)' },
    consumedInput: true,
    triggeringLine: 4,
    beforeState: Q0,
    afterState: qRL('a'),
    beforeStack: stack(B, sp('a'), sp('b')),
    afterStack: stack(B, sp('a'), sp('b')),
    explanationCode: 'ENTER_RELEASE_SEARCH',
  },
  {
    step: 5,
    rule: 'R11',
    input: null,
    consumedInput: false,
    triggeringLine: 4,
    beforeState: qRL('a'),
    afterState: qRL('a'),
    beforeStack: stack(B, sp('a'), sp('b')),
    afterStack: stack(B, sp('a')),
    explanationCode: 'RELEASE_POP_NEWER_SAVEPOINT',
  },
  {
    step: 6,
    rule: 'R10',
    input: null,
    consumedInput: false,
    triggeringLine: 4,
    beforeState: qRL('a'),
    afterState: Q0,
    beforeStack: stack(B, sp('a')),
    afterStack: stack(B),
    explanationCode: 'RELEASE_POP_TARGET',
  },
  {
    step: 7,
    rule: 'R3',
    input: { kind: 'COMMIT', line: 5, index: 4, raw: 'COMMIT' },
    consumedInput: true,
    triggeringLine: 5,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B),
    afterStack: stack(),
    explanationCode: 'COMMIT_POP_BOUNDARY',
  },
];

const G11_TRACE: readonly TransitionEvent[] = [
  {
    step: 1,
    rule: 'R1',
    input: { kind: 'BEGIN', line: 1, index: 0, raw: 'BEGIN' },
    consumedInput: true,
    triggeringLine: 1,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(),
    afterStack: stack(B),
    explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
  },
  {
    step: 2,
    rule: 'R2a',
    input: { kind: 'SAVE', id: 'a', line: 2, index: 1, raw: 'SAVE(a)' },
    consumedInput: true,
    triggeringLine: 2,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B),
    afterStack: stack(B, sp('a')),
    explanationCode: 'PUSH_SAVEPOINT',
  },
  {
    step: 3,
    rule: 'R6',
    input: {
      kind: 'ROLLBACK',
      id: 'b',
      line: 3,
      index: 2,
      raw: 'ROLLBACK(b)',
    },
    consumedInput: true,
    triggeringLine: 3,
    beforeState: Q0,
    afterState: qRB('b'),
    beforeStack: stack(B, sp('a')),
    afterStack: stack(B, sp('a')),
    explanationCode: 'ENTER_ROLLBACK_SEARCH',
  },
  {
    step: 4,
    rule: 'R9',
    input: null,
    consumedInput: false,
    triggeringLine: 3,
    beforeState: qRB('b'),
    afterState: qRB('b'),
    beforeStack: stack(B, sp('a')),
    afterStack: stack(B),
    explanationCode: 'ROLLBACK_POP_NEWER_SAVEPOINT',
  },
  {
    step: 5,
    rule: 'R12',
    input: null,
    consumedInput: false,
    triggeringLine: 3,
    beforeState: qRB('b'),
    afterState: Q_REJECT,
    beforeStack: stack(B),
    afterStack: stack(B),
    explanationCode: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
  },
];

const G12_TRACE: readonly TransitionEvent[] = [
  {
    step: 1,
    rule: 'R1',
    input: { kind: 'BEGIN', line: 1, index: 0, raw: 'BEGIN' },
    consumedInput: true,
    triggeringLine: 1,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(),
    afterStack: stack(B),
    explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
  },
  {
    step: 2,
    rule: 'R2a',
    input: { kind: 'SAVE', id: 'a', line: 2, index: 1, raw: 'SAVE(a)' },
    consumedInput: true,
    triggeringLine: 2,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B),
    afterStack: stack(B, sp('a')),
    explanationCode: 'PUSH_SAVEPOINT',
  },
  {
    step: 3,
    rule: 'R1',
    input: { kind: 'BEGIN', line: 3, index: 2, raw: 'BEGIN' },
    consumedInput: true,
    triggeringLine: 3,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B, sp('a')),
    afterStack: stack(B, sp('a'), B),
    explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
  },
  {
    step: 4,
    rule: 'R2a',
    input: { kind: 'SAVE', id: 'b', line: 4, index: 3, raw: 'SAVE(b)' },
    consumedInput: true,
    triggeringLine: 4,
    beforeState: Q0,
    afterState: Q0,
    beforeStack: stack(B, sp('a'), B),
    afterStack: stack(B, sp('a'), B, sp('b')),
    explanationCode: 'PUSH_SAVEPOINT',
  },
  {
    step: 5,
    rule: 'R6',
    input: {
      kind: 'ROLLBACK',
      id: 'a',
      line: 5,
      index: 4,
      raw: 'ROLLBACK(a)',
    },
    consumedInput: true,
    triggeringLine: 5,
    beforeState: Q0,
    afterState: qRB('a'),
    beforeStack: stack(B, sp('a'), B, sp('b')),
    afterStack: stack(B, sp('a'), B, sp('b')),
    explanationCode: 'ENTER_ROLLBACK_SEARCH',
  },
  {
    step: 6,
    rule: 'R9',
    input: null,
    consumedInput: false,
    triggeringLine: 5,
    beforeState: qRB('a'),
    afterState: qRB('a'),
    beforeStack: stack(B, sp('a'), B, sp('b')),
    afterStack: stack(B, sp('a'), B),
    explanationCode: 'ROLLBACK_POP_NEWER_SAVEPOINT',
  },
  {
    step: 7,
    rule: 'R12',
    input: null,
    consumedInput: false,
    triggeringLine: 5,
    beforeState: qRB('a'),
    afterState: Q_REJECT,
    beforeStack: stack(B, sp('a'), B),
    afterStack: stack(B, sp('a'), B),
    explanationCode: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
  },
];

export const CRITICAL_GOLDEN_TRACES: Readonly<
  Record<CriticalTraceFixtureId, readonly TransitionEvent[]>
> = {
  G08: G08_TRACE,
  G09: G09_TRACE,
  G11: G11_TRACE,
  G12: G12_TRACE,
};

export const GOLDEN_FIXTURES: readonly GoldenFixture[] = [
  {
    id: 'G01',
    source: '',
    observation: 'Empty input accepts in q₀ with [Z₀] (Frame 0 only)',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'CLOSED',
    expectedFinalState: Q0,
    expectedFinalStack: stack(),
    expectedProcessedInputCount: 0,
    expectedRejection: null,
    expectedRuleSequence: [],
    expectedTrace: [],
  },
  {
    id: 'G02',
    source: 'BEGIN',
    observation: 'Single unclosed BEGIN is accepted with open scope [Z₀, B]',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'OPEN_SCOPES',
    expectedFinalState: Q0,
    expectedFinalStack: stack(B),
    expectedProcessedInputCount: 1,
    expectedRejection: null,
    expectedRuleSequence: ['R1'],
  },
  {
    id: 'G03',
    source: 'COMMIT',
    observation: 'COMMIT on [Z₀] rejects via R5',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(),
    expectedProcessedInputCount: 1,
    expectedRejection: {
      rule: 'R5',
      line: 1,
      code: 'NO_ACTIVE_TRANSACTION_FOR_COMMIT',
    },
    expectedRuleSequence: ['R5'],
  },
  {
    id: 'G04',
    source: 'SAVE(a)',
    observation: 'SAVE(a) on [Z₀] rejects via R2b',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(),
    expectedProcessedInputCount: 1,
    expectedRejection: {
      rule: 'R2b',
      line: 1,
      code: 'NO_ACTIVE_TRANSACTION_FOR_SAVE',
    },
    expectedRuleSequence: ['R2b'],
  },
  {
    id: 'G05',
    source: 'BEGIN\nCOMMIT',
    observation: 'Matched BEGIN and COMMIT accept closed at [Z₀]',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'CLOSED',
    expectedFinalState: Q0,
    expectedFinalStack: stack(),
    expectedProcessedInputCount: 2,
    expectedRejection: null,
    expectedRuleSequence: ['R1', 'R3'],
  },
  {
    id: 'G06',
    source: 'BEGIN\nSAVE(a)\nCOMMIT',
    observation:
      'COMMIT while S(a) is on top rejects via R4 with [Z₀, B, S(a)]',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(B, sp('a')),
    expectedProcessedInputCount: 3,
    expectedRejection: {
      rule: 'R4',
      line: 3,
      code: 'OPEN_SAVEPOINT_BLOCKS_COMMIT',
    },
    expectedRuleSequence: ['R1', 'R2a', 'R4'],
  },
  {
    id: 'G07',
    source: 'BEGIN\nSAVE(a)\nRELEASE(a)\nCOMMIT',
    observation: 'RELEASE(a) pops target via R7→R10 before COMMIT succeeds',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'CLOSED',
    expectedFinalState: Q0,
    expectedFinalStack: stack(),
    expectedProcessedInputCount: 4,
    expectedRejection: null,
    expectedRuleSequence: ['R1', 'R2a', 'R7', 'R10', 'R3'],
  },
  {
    id: 'G08',
    source: 'BEGIN\nSAVE(a)\nSAVE(b)\nROLLBACK(a)\nRELEASE(a)\nCOMMIT',
    observation:
      'R6→R9→R8 retains S(a), then R7→R10 removes S(a) before COMMIT',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'CLOSED',
    expectedFinalState: Q0,
    expectedFinalStack: stack(),
    expectedProcessedInputCount: 6,
    expectedRejection: null,
    expectedRuleSequence: [
      'R1',
      'R2a',
      'R2a',
      'R6',
      'R9',
      'R8',
      'R7',
      'R10',
      'R3',
    ],
    expectedTrace: G08_TRACE,
  },
  {
    id: 'G09',
    source: 'BEGIN\nSAVE(a)\nSAVE(b)\nRELEASE(a)\nCOMMIT',
    observation:
      'RELEASE(a) unwinds S(b) and S(a) via R7→R11→R10 before COMMIT',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'CLOSED',
    expectedFinalState: Q0,
    expectedFinalStack: stack(),
    expectedProcessedInputCount: 5,
    expectedRejection: null,
    expectedRuleSequence: ['R1', 'R2a', 'R2a', 'R7', 'R11', 'R10', 'R3'],
    expectedTrace: G09_TRACE,
  },
  {
    id: 'G10',
    source: 'BEGIN\nSAVE(a)\nROLLBACK(a)\nCOMMIT',
    observation: 'R8 retains S(a), so subsequent COMMIT rejects via R4',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(B, sp('a')),
    expectedProcessedInputCount: 4,
    expectedRejection: {
      rule: 'R4',
      line: 4,
      code: 'OPEN_SAVEPOINT_BLOCKS_COMMIT',
    },
    expectedRuleSequence: ['R1', 'R2a', 'R6', 'R8', 'R4'],
  },
  {
    id: 'G11',
    source: 'BEGIN\nSAVE(a)\nROLLBACK(b)',
    observation: 'R6→R9→R12 rejects and keeps partial pop [Z₀, B]',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(B),
    expectedProcessedInputCount: 3,
    expectedRejection: {
      rule: 'R12',
      line: 3,
      code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
    },
    expectedRuleSequence: ['R1', 'R2a', 'R6', 'R9', 'R12'],
    expectedTrace: G11_TRACE,
  },
  {
    id: 'G12',
    source: 'BEGIN\nSAVE(a)\nBEGIN\nSAVE(b)\nROLLBACK(a)',
    observation:
      'R6→R9→R12 stops at nested B with partial pop [Z₀, B, S(a), B]',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(B, sp('a'), B),
    expectedProcessedInputCount: 5,
    expectedRejection: {
      rule: 'R12',
      line: 5,
      code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
    },
    expectedRuleSequence: ['R1', 'R2a', 'R1', 'R2a', 'R6', 'R9', 'R12'],
    expectedTrace: G12_TRACE,
  },
  {
    id: 'G13',
    source: 'BEGIN\nBEGIN\nCOMMIT\nCOMMIT',
    observation: 'Nested abstract BEGIN/COMMIT boundaries are accepted closed',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'CLOSED',
    expectedFinalState: Q0,
    expectedFinalStack: stack(),
    expectedProcessedInputCount: 4,
    expectedRejection: null,
    expectedRuleSequence: ['R1', 'R1', 'R3', 'R3'],
  },
  {
    id: 'G14',
    source: 'BEGIN\nSAVE(a)\nSAVE(a)\nRELEASE(a)',
    observation:
      'Duplicate savepoint RELEASE(a) removes closest S(a) only, leaving [Z₀, B, S(a)]',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'OPEN_SCOPES',
    expectedFinalState: Q0,
    expectedFinalStack: stack(B, sp('a')),
    expectedProcessedInputCount: 4,
    expectedRejection: null,
    expectedRuleSequence: ['R1', 'R2a', 'R2a', 'R7', 'R10'],
  },
  {
    id: 'G15',
    source: 'BEGIN\nSAVE(a)',
    observation: 'Valid prefix with open transaction and savepoint is accepted',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'OPEN_SCOPES',
    expectedFinalState: Q0,
    expectedFinalStack: stack(B, sp('a')),
    expectedProcessedInputCount: 2,
    expectedRejection: null,
    expectedRuleSequence: ['R1', 'R2a'],
  },
  {
    id: 'G16',
    source: 'BEGIN\nRELEASE(a)',
    observation:
      'Missing savepoint in RELEASE(a) rejects via R7→R13 at [Z₀, B]',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(B),
    expectedProcessedInputCount: 2,
    expectedRejection: {
      rule: 'R13',
      line: 2,
      code: 'RELEASE_TARGET_NOT_IN_SCOPE',
    },
    expectedRuleSequence: ['R1', 'R7', 'R13'],
  },
  {
    id: 'G17',
    source: 'ROLLBACK(a)',
    observation: 'ROLLBACK(a) on [Z₀] rejects via R6→R12',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(),
    expectedProcessedInputCount: 1,
    expectedRejection: {
      rule: 'R12',
      line: 1,
      code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
    },
    expectedRuleSequence: ['R6', 'R12'],
  },
  {
    id: 'G18',
    source: 'BEGIN\nSAVE(a)\nBEGIN\nCOMMIT',
    observation: 'Inner scope closes while outer S(a) remains open',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'OPEN_SCOPES',
    expectedFinalState: Q0,
    expectedFinalStack: stack(B, sp('a')),
    expectedProcessedInputCount: 4,
    expectedRejection: null,
    expectedRuleSequence: ['R1', 'R2a', 'R1', 'R3'],
  },
  {
    id: 'G19',
    source: 'BEGIN\nSAVE(a)\nBEGIN\nRELEASE(a)',
    observation:
      'R7→R13 rejects at inner B because outer S(a) is inaccessible across boundary',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(B, sp('a'), B),
    expectedProcessedInputCount: 4,
    expectedRejection: {
      rule: 'R13',
      line: 4,
      code: 'RELEASE_TARGET_NOT_IN_SCOPE',
    },
    expectedRuleSequence: ['R1', 'R2a', 'R1', 'R7', 'R13'],
  },
  {
    id: 'G20',
    source: 'BEGIN\nSAVE(a)\nRELEASE(a)\nRELEASE(a)',
    observation: 'Second RELEASE(a) rejects via R7→R13 at [Z₀, B]',
    expectedStatus: 'REJECTED',
    expectedClosure: null,
    expectedFinalState: Q_REJECT,
    expectedFinalStack: stack(B),
    expectedProcessedInputCount: 4,
    expectedRejection: {
      rule: 'R13',
      line: 4,
      code: 'RELEASE_TARGET_NOT_IN_SCOPE',
    },
    expectedRuleSequence: ['R1', 'R2a', 'R7', 'R10', 'R7', 'R13'],
  },
  {
    id: 'G21',
    source: 'BEGIN\nSAVE(a)\nSAVE(a)\nROLLBACK(a)',
    observation:
      'R6→R8 matches nearest S(a) immediately and retains both: [Z₀, B, S(a), S(a)]',
    expectedStatus: 'ACCEPTED',
    expectedClosure: 'OPEN_SCOPES',
    expectedFinalState: Q0,
    expectedFinalStack: stack(B, sp('a'), sp('a')),
    expectedProcessedInputCount: 4,
    expectedRejection: null,
    expectedRuleSequence: ['R1', 'R2a', 'R2a', 'R6', 'R8'],
  },
];

export const GOLDEN_FIXTURE_BY_ID: Readonly<
  Record<GoldenFixtureId, GoldenFixture>
> = Object.fromEntries(
  GOLDEN_FIXTURES.map((fixture) => [fixture.id, fixture]),
) as Readonly<Record<GoldenFixtureId, GoldenFixture>>;

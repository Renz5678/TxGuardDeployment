/**
 * Curated opt-in Live Ledger presets pairing formal DPDA control sequences
 * with allowlisted TRANSFER(from, to, amount) actions (D14).
 */
export type LedgerExamplePreset = {
  readonly id: 'L01' | 'L02' | 'L03' | 'L04';
  readonly title: string;
  readonly goldenRef: 'G08' | 'G06' | 'G12' | 'G15';
  readonly expectedVerdict: 'COMMITTED' | 'BLOCKED';
  readonly description: string;
  readonly source: string;
};

export const LEDGER_EXAMPLES: readonly [
  LedgerExamplePreset,
  LedgerExamplePreset,
  LedgerExamplePreset,
  LedgerExamplePreset,
] = [
  {
    id: 'L01',
    title: 'L01 / G08 — Valid savepoint rollback and commit',
    goldenRef: 'G08',
    expectedVerdict: 'COMMITTED',
    description:
      'Transfers 200 from Alice to Bob, rolls back an intermediate Bob-to-Carol transfer via SAVE(a), releases a, and commits.',
    source: [
      'BEGIN',
      'TRANSFER(Alice, Bob, 200)',
      'SAVE(a)',
      'TRANSFER(Bob, Carol, 150)',
      'SAVE(b)',
      'ROLLBACK(a)',
      'RELEASE(a)',
      'COMMIT',
    ].join('\n'),
  },
  {
    id: 'L02',
    title: 'L02 / G06 — Blocked commit with open savepoint (R4)',
    goldenRef: 'G06',
    expectedVerdict: 'BLOCKED',
    description:
      'Attempts COMMIT while SAVE(a) is still active. TxGuard blocks with HTTP 422 (R4) and sends 0 SQL queries.',
    source: ['BEGIN', 'TRANSFER(Alice, Bob, 100)', 'SAVE(a)', 'COMMIT'].join(
      '\n',
    ),
  },
  {
    id: 'L03',
    title: 'L03 / G12 — Blocked cross-scope rollback (R12)',
    goldenRef: 'G12',
    expectedVerdict: 'BLOCKED',
    description:
      'Tries to roll back outer savepoint a from inside a nested BEGIN block. TxGuard blocks with HTTP 422 (R12) and sends 0 SQL queries.',
    source: [
      'BEGIN',
      'SAVE(a)',
      'BEGIN',
      'TRANSFER(Alice, Bob, 50)',
      'ROLLBACK(a)',
      'COMMIT',
      'RELEASE(a)',
      'COMMIT',
    ].join('\n'),
  },
  {
    id: 'L04',
    title: 'L04 / G15 — Blocked unclosed transaction (OPEN SCOPES)',
    goldenRef: 'G15',
    expectedVerdict: 'BLOCKED',
    description:
      'Ends with an open transaction and savepoint. TxGuard blocks with HTTP 422 so live database locks are never left open.',
    source: ['BEGIN', 'TRANSFER(Alice, Bob, 50)', 'SAVE(a)'].join('\n'),
  },
];

export const DEFAULT_LEDGER_EXAMPLE: LedgerExamplePreset = LEDGER_EXAMPLES[0];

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
    title: 'Savepoint rollback (G08)',
    goldenRef: 'G08',
    expectedVerdict: 'COMMITTED',
    description:
      'Alice pays Bob 200. The script rolls back Bob’s transfer to Carol before it commits.',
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
    title: 'Open savepoint (G06)',
    goldenRef: 'G06',
    expectedVerdict: 'BLOCKED',
    description: 'Rule R4 blocks COMMIT while savepoint a is open.',
    source: ['BEGIN', 'TRANSFER(Alice, Bob, 100)', 'SAVE(a)', 'COMMIT'].join(
      '\n',
    ),
  },
  {
    id: 'L03',
    title: 'Cross-scope rollback (G12)',
    goldenRef: 'G12',
    expectedVerdict: 'BLOCKED',
    description:
      'Rule R12 blocks a rollback to an outer savepoint from a nested transaction.',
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
    title: 'Open transaction (G15)',
    goldenRef: 'G15',
    expectedVerdict: 'BLOCKED',
    description:
      'TxGuard blocks the script because the transaction and its savepoint are still open.',
    source: ['BEGIN', 'TRANSFER(Alice, Bob, 50)', 'SAVE(a)'].join('\n'),
  },
];

export const DEFAULT_LEDGER_EXAMPLE: LedgerExamplePreset = LEDGER_EXAMPLES[0];

/** Finite savepoint identifier alphabet ID = {a, b, c, d, e} (D06). */
export const SAVEPOINT_IDS = ['a', 'b', 'c', 'd', 'e'] as const;

export type SavepointId = (typeof SAVEPOINT_IDS)[number];

const SAVEPOINT_ID_SET: ReadonlySet<string> = new Set(SAVEPOINT_IDS);

export function isSavepointId(value: string): value is SavepointId {
  return SAVEPOINT_ID_SET.has(value);
}

export const FORMAL_STATE_COUNT = 2 + 2 * SAVEPOINT_IDS.length;

export const RULE_IDS = [
  'R1',
  'R2a',
  'R2b',
  'R3',
  'R4',
  'R5',
  'R6',
  'R7',
  'R8',
  'R9',
  'R10',
  'R11',
  'R12',
  'R13',
  'R14',
] as const;

/** Defensive cap enforced by the store boundary before validate(), never inside the DPDA engine. */
export const MAX_OPERATIONS_LIMIT = 1000;

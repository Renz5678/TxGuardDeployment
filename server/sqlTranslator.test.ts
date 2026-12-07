import { describe, expect, it } from 'vitest';
import { evaluateLedgerScript } from './ledgerScript.ts';
import { translateStepsToSql } from './sqlTranslator.ts';

describe('translateStepsToSql', () => {
  it('translates G08 with transfers into parameterized SQL statements', () => {
    const script = [
      'BEGIN',
      'TRANSFER(Alice, Bob, 200)',
      'SAVE(a)',
      'TRANSFER(Bob, Carol, 150)',
      'SAVE(b)',
      'ROLLBACK(a)',
      'RELEASE(a)',
      'COMMIT',
    ].join('\n');

    const evaluated = evaluateLedgerScript(script);
    if (evaluated.status !== 'ALLOWED') {
      throw new Error(`Expected ALLOWED script, got ${evaluated.status}`);
    }

    const sqlPlan = translateStepsToSql(evaluated.steps);
    expect(sqlPlan).toEqual([
      { line: 1, label: 'BEGIN', sql: 'BEGIN', params: [] },
      {
        line: 2,
        label: 'Debit Alice (-200)',
        sql: 'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
        params: [200, 'Alice'],
      },
      {
        line: 2,
        label: 'Credit Bob (+200)',
        sql: 'UPDATE demo_accounts SET balance = balance + $1 WHERE name = $2',
        params: [200, 'Bob'],
      },
      { line: 3, label: 'SAVE(a)', sql: 'SAVEPOINT sp_a', params: [] },
      {
        line: 4,
        label: 'Debit Bob (-150)',
        sql: 'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
        params: [150, 'Bob'],
      },
      {
        line: 4,
        label: 'Credit Carol (+150)',
        sql: 'UPDATE demo_accounts SET balance = balance + $1 WHERE name = $2',
        params: [150, 'Carol'],
      },
      { line: 5, label: 'SAVE(b)', sql: 'SAVEPOINT sp_b', params: [] },
      {
        line: 6,
        label: 'ROLLBACK(a)',
        sql: 'ROLLBACK TO SAVEPOINT sp_a',
        params: [],
      },
      {
        line: 7,
        label: 'RELEASE(a)',
        sql: 'RELEASE SAVEPOINT sp_a',
        params: [],
      },
      { line: 8, label: 'COMMIT', sql: 'COMMIT', params: [] },
    ]);
  });

  it('translates nested BEGIN, inner savepoints, and nested COMMIT scopes using synthetic savepoints', () => {
    const script = [
      'BEGIN',
      'BEGIN',
      'SAVE(a)',
      'TRANSFER(Alice, Carol, 75)',
      'ROLLBACK(a)',
      'RELEASE(a)',
      'BEGIN',
      'TRANSFER(Bob, Carol, 25)',
      'COMMIT',
      'COMMIT',
      'COMMIT',
    ].join('\n');

    const evaluated = evaluateLedgerScript(script);
    if (evaluated.status !== 'ALLOWED') {
      throw new Error(`Expected ALLOWED script, got ${evaluated.status}`);
    }

    const sqlPlan = translateStepsToSql(evaluated.steps);
    expect(sqlPlan.map((stmt) => stmt.sql)).toEqual([
      'BEGIN',
      'SAVEPOINT __tx_scope_2',
      'SAVEPOINT sp_a',
      'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
      'UPDATE demo_accounts SET balance = balance + $1 WHERE name = $2',
      'ROLLBACK TO SAVEPOINT sp_a',
      'RELEASE SAVEPOINT sp_a',
      'SAVEPOINT __tx_scope_3',
      'UPDATE demo_accounts SET balance = balance - $1 WHERE name = $2',
      'UPDATE demo_accounts SET balance = balance + $1 WHERE name = $2',
      'RELEASE SAVEPOINT __tx_scope_3',
      'RELEASE SAVEPOINT __tx_scope_2',
      'COMMIT',
    ]);
  });

  it('throws if called directly with unclosed transactions or depth-0 control/transfer operations', () => {
    expect(() =>
      translateStepsToSql([
        {
          kind: 'CONTROL',
          line: 1,
          raw: 'BEGIN',
          operation: { kind: 'BEGIN', line: 1, index: 0, raw: 'BEGIN' },
        },
      ]),
    ).toThrow(/unclosed transaction depth 1/i);

    expect(() =>
      translateStepsToSql([
        {
          kind: 'CONTROL',
          line: 1,
          raw: 'COMMIT',
          operation: { kind: 'COMMIT', line: 1, index: 0, raw: 'COMMIT' },
        },
      ]),
    ).toThrow(/COMMIT at transaction depth 0/i);

    expect(() =>
      translateStepsToSql([
        {
          kind: 'CONTROL',
          line: 1,
          raw: 'SAVE(a)',
          operation: {
            kind: 'SAVE',
            id: 'a',
            line: 1,
            index: 0,
            raw: 'SAVE(a)',
          },
        },
      ]),
    ).toThrow(/Invalid SAVE\(a\) at transaction depth 0/i);

    expect(() =>
      translateStepsToSql([
        {
          kind: 'CONTROL',
          line: 1,
          raw: 'ROLLBACK(a)',
          operation: {
            kind: 'ROLLBACK',
            id: 'a',
            line: 1,
            index: 0,
            raw: 'ROLLBACK(a)',
          },
        },
      ]),
    ).toThrow(/Invalid ROLLBACK\(a\) at transaction depth 0/i);

    expect(() =>
      translateStepsToSql([
        {
          kind: 'CONTROL',
          line: 1,
          raw: 'RELEASE(a)',
          operation: {
            kind: 'RELEASE',
            id: 'a',
            line: 1,
            index: 0,
            raw: 'RELEASE(a)',
          },
        },
      ]),
    ).toThrow(/Invalid RELEASE\(a\) at transaction depth 0/i);

    expect(() =>
      translateStepsToSql([
        {
          kind: 'ACTION',
          line: 1,
          raw: 'TRANSFER(Alice, Bob, 10)',
          action: { kind: 'TRANSFER', from: 'Alice', to: 'Bob', amount: 10 },
        },
      ]),
    ).toThrow(/outside an active transaction/i);
  });
});

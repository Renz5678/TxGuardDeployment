import { describe, expect, it } from 'vitest';
import { evaluateLedgerScript, extractControlSource } from './ledgerScript.ts';

describe('evaluateLedgerScript', () => {
  it('allows G08 with valid transfers and preserves physical line numbers', () => {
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

    const result = evaluateLedgerScript(script);
    expect(result.status).toBe('ALLOWED');
    if (result.status !== 'ALLOWED') {
      return;
    }

    expect(result.validation.status).toBe('ACCEPTED');
    expect(result.validation.closure).toBe('CLOSED');
    expect(result.controlSource).toBe(
      [
        'BEGIN',
        'SAVE(a)',
        'SAVE(b)',
        'ROLLBACK(a)',
        'RELEASE(a)',
        'COMMIT',
      ].join('\n'),
    );
    expect(result.steps).toHaveLength(8);
    expect(result.steps[1]).toEqual({
      kind: 'ACTION',
      line: 2,
      raw: 'TRANSFER(Alice, Bob, 200)',
      action: { kind: 'TRANSFER', from: 'Alice', to: 'Bob', amount: 200 },
    });
    expect(result.steps[7]?.line).toBe(8);
  });

  it('blocks G06 (R4) with exact physical line number when open savepoint blocks COMMIT', () => {
    const script = [
      'BEGIN',
      'TRANSFER(Alice, Bob, 100)',
      'SAVE(a)',
      'COMMIT',
    ].join('\n');

    const result = evaluateLedgerScript(script);
    expect(result.status).toBe('BLOCKED');
    if (result.status !== 'BLOCKED' || result.reason !== 'REJECTED') {
      throw new Error(`Expected REJECTED block, got ${result.status}`);
    }

    expect(result.validation.rejection.rule).toBe('R4');
    expect(result.validation.rejection.line).toBe(4);
  });

  it('blocks G12 (R12) on cross-scope rollback', () => {
    const script = [
      'BEGIN',
      'SAVE(a)',
      'BEGIN',
      'TRANSFER(Alice, Bob, 50)',
      'ROLLBACK(a)',
      'COMMIT',
      'RELEASE(a)',
      'COMMIT',
    ].join('\n');

    const result = evaluateLedgerScript(script);
    expect(result.status).toBe('BLOCKED');
    if (result.status !== 'BLOCKED' || result.reason !== 'REJECTED') {
      throw new Error(`Expected REJECTED block, got ${result.status}`);
    }

    expect(result.validation.rejection.rule).toBe('R12');
    expect(result.validation.rejection.line).toBe(5);
  });

  it('blocks G04 (R2b), R5, and R13 rejections with exact line numbers', () => {
    const r2b = evaluateLedgerScript('SAVE(a)');
    expect(r2b.status).toBe('BLOCKED');
    if (r2b.status !== 'BLOCKED' || r2b.reason !== 'REJECTED') {
      throw new Error(`Expected REJECTED block for R2b, got ${r2b.status}`);
    }
    expect(r2b.validation.rejection.rule).toBe('R2b');
    expect(r2b.validation.rejection.line).toBe(1);

    const r5 = evaluateLedgerScript('COMMIT');
    expect(r5.status).toBe('BLOCKED');
    if (r5.status !== 'BLOCKED' || r5.reason !== 'REJECTED') {
      throw new Error(`Expected REJECTED block for R5, got ${r5.status}`);
    }
    expect(r5.validation.rejection.rule).toBe('R5');
    expect(r5.validation.rejection.line).toBe(1);

    const r13 = evaluateLedgerScript(
      ['BEGIN', 'TRANSFER(Alice, Bob, 50)', 'RELEASE(a)', 'COMMIT'].join('\n'),
    );
    expect(r13.status).toBe('BLOCKED');
    if (r13.status !== 'BLOCKED' || r13.reason !== 'REJECTED') {
      throw new Error(`Expected REJECTED block for R13, got ${r13.status}`);
    }
    expect(r13.validation.rejection.rule).toBe('R13');
    expect(r13.validation.rejection.line).toBe(3);
  });

  it('blocks empty and whitespace-only scripts as INPUT_ERROR', () => {
    for (const emptyScript of ['', '   \n\t  \r\n']) {
      const result = evaluateLedgerScript(emptyScript);
      expect(result.status).toBe('BLOCKED');
      if (result.status !== 'BLOCKED' || result.reason !== 'INPUT_ERROR') {
        throw new Error(
          `Expected INPUT_ERROR for empty script, got ${result.status}`,
        );
      }
      expect(result.message).toContain('Script is empty');
    }
  });

  it('blocks G15 when DPDA ends in ACCEPTED OPEN_SCOPES', () => {
    const script = ['BEGIN', 'TRANSFER(Alice, Bob, 100)', 'SAVE(a)'].join('\n');

    const result = evaluateLedgerScript(script);
    expect(result.status).toBe('BLOCKED');
    if (result.status !== 'BLOCKED' || result.reason !== 'OPEN_SCOPES') {
      throw new Error(`Expected OPEN_SCOPES block, got ${result.status}`);
    }

    expect(result.validation.status).toBe('ACCEPTED');
    expect(result.validation.closure).toBe('OPEN_SCOPES');
  });

  it('blocks SQL injection attempts and raw SQL as INPUT_ERROR', () => {
    const payloads = [
      'BEGIN\nDROP TABLE demo_accounts;\nCOMMIT',
      'BEGIN\nTRANSFER(Alice, Bob, 100); DROP TABLE demo_accounts;\nCOMMIT',
      "BEGIN\nTRANSFER(Alice'; DROP TABLE demo_accounts; --, Bob, 50)\nCOMMIT",
      'BEGIN\nSELECT * FROM demo_accounts\nCOMMIT',
    ];

    for (const payload of payloads) {
      const result = evaluateLedgerScript(payload);
      expect(result.status).toBe('BLOCKED');
      if (result.status !== 'BLOCKED') {
        continue;
      }
      expect(result.reason).toBe('INPUT_ERROR');
    }
  });

  it('blocks invalid accounts, self-transfers, invalid amounts, and unscoped transfers', () => {
    const invalidScripts = [
      'BEGIN\nTRANSFER(Dave, Bob, 50)\nCOMMIT',
      'BEGIN\nTRANSFER(Alice, Alice, 50)\nCOMMIT',
      'BEGIN\nTRANSFER(Alice, Bob, 0)\nCOMMIT',
      'BEGIN\nTRANSFER(Alice, Bob, -50)\nCOMMIT',
      'BEGIN\nTRANSFER(Alice, Bob, 12.5)\nCOMMIT',
      'BEGIN\nTRANSFER(Alice, Bob, 1000001)\nCOMMIT',
      'TRANSFER(Alice, Bob, 50)',
      'BEGIN\nCOMMIT\nTRANSFER(Alice, Bob, 50)',
      'BEGIN\nTRANSFER(Alice, Bob, 50)\nCOMMIT\nBEGIN\nTRANSFER(Bob, Carol, 25)\nCOMMIT',
    ];

    for (const script of invalidScripts) {
      const result = evaluateLedgerScript(script);
      expect(result.status).toBe('BLOCKED');
      if (result.status !== 'BLOCKED') {
        continue;
      }
      expect(result.reason).toBe('INPUT_ERROR');
    }
  });

  it('allows nested transactions inside one top-level BEGIN ... COMMIT block', () => {
    const nested = evaluateLedgerScript(
      [
        'BEGIN',
        'TRANSFER(Alice, Bob, 50)',
        'BEGIN',
        'TRANSFER(Bob, Carol, 25)',
        'COMMIT',
        'COMMIT',
      ].join('\n'),
    );
    expect(nested.status).toBe('ALLOWED');
  });

  it('allows 1,000 total steps and blocks 1,001 steps with APPLICATION_LIMIT', () => {
    const okLines = ['BEGIN'];
    for (let i = 0; i < 998; i += 1) {
      okLines.push('TRANSFER(Alice, Bob, 1)');
    }
    okLines.push('COMMIT');
    expect(okLines).toHaveLength(1000);

    const allowed = evaluateLedgerScript(okLines.join('\n'));
    expect(allowed.status).toBe('ALLOWED');

    const overLines = ['BEGIN'];
    for (let i = 0; i < 999; i += 1) {
      overLines.push('TRANSFER(Alice, Bob, 1)');
    }
    overLines.push('COMMIT');
    expect(overLines).toHaveLength(1001);

    const blocked = evaluateLedgerScript(overLines.join('\n'));
    expect(blocked.status).toBe('BLOCKED');
    if (
      blocked.status !== 'BLOCKED' ||
      blocked.reason !== 'APPLICATION_LIMIT'
    ) {
      throw new Error(
        `Expected APPLICATION_LIMIT block, got ${blocked.status}`,
      );
    }
    expect(blocked.operationCount).toBe(1001);
    expect(blocked.limit).toBe(1000);
  });

  it('merges and sorts combined TRANSFER and control syntax diagnostics by physical line', () => {
    const script = [
      'BEGIN',
      'TRANSFER(Alice, Alice, 50)',
      'BAD_COMMAND',
      'TRANSFER(Dave, Bob, 10)',
      'COMMIT',
    ].join('\n');

    const result = evaluateLedgerScript(script);
    expect(result.status).toBe('BLOCKED');
    if (result.status !== 'BLOCKED' || result.reason !== 'INPUT_ERROR') {
      throw new Error(`Expected INPUT_ERROR, got ${result.status}`);
    }
    expect(result.diagnostics.map((d) => d.line)).toEqual([2, 3, 4]);
    expect(result.message).toBe(result.diagnostics[0].message);
  });

  it('extracts compact control lines for DPDA Studio sync', () => {
    const script = [
      '  BEGIN  ',
      '',
      '  TRANSFER(Alice, Bob, 200)',
      'SAVE(a)',
      'RELEASE(a)',
      'COMMIT',
    ].join('\r\n');

    expect(extractControlSource(script)).toBe(
      ['BEGIN', 'SAVE(a)', 'RELEASE(a)', 'COMMIT'].join('\n'),
    );
  });
});

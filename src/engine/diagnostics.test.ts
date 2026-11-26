import { describe, expect, it } from 'vitest';
import { SAVEPOINT_IDS } from './config.ts';
import { formatDiagnostic } from './diagnostics.ts';

describe('formatDiagnostic', () => {
  it('formats INVALID_STATEMENT_NOTATION with line, Input notation origin, and expected example', () => {
    const result = formatDiagnostic({
      code: 'INVALID_STATEMENT_NOTATION',
      line: 4,
      raw: 'SAVEPOINT a',
    });

    expect(result.code).toBe('INVALID_STATEMENT_NOTATION');
    expect(result.line).toBe(4);
    expect(result.origin).toBe('Input notation');
    expect(result.message).toContain('Line 4');
    expect(result.message).toContain('BEGIN');
    expect(result.message).toContain('COMMIT');
    expect(result.message).toContain('SAVE(a)');
  });

  it('formats UNSUPPORTED_SAVEPOINT_ID with and without targetId against SAVEPOINT_IDS', () => {
    const allowedText = SAVEPOINT_IDS.join(', ');

    const withTarget = formatDiagnostic({
      code: 'UNSUPPORTED_SAVEPOINT_ID',
      line: 2,
      raw: 'SAVE(z)',
      targetId: 'z',
    });
    expect(withTarget.code).toBe('UNSUPPORTED_SAVEPOINT_ID');
    expect(withTarget.line).toBe(2);
    expect(withTarget.origin).toBe('Input notation');
    expect(withTarget.message).toContain('Line 2');
    expect(withTarget.message).toContain('"z"');
    expect(withTarget.message).toContain(allowedText);

    const withoutTarget = formatDiagnostic({
      code: 'UNSUPPORTED_SAVEPOINT_ID',
      line: 5,
    });
    expect(withoutTarget.code).toBe('UNSUPPORTED_SAVEPOINT_ID');
    expect(withoutTarget.line).toBe(5);
    expect(withoutTarget.origin).toBe('Input notation');
    expect(withoutTarget.message).toContain('Line 5');
    expect(withoutTarget.message).toContain(allowedText);
  });

  it('formats all five DPDA rejection diagnostic codes with exact rule origin and line', () => {
    const saveNoTx = formatDiagnostic({
      code: 'NO_ACTIVE_TRANSACTION_FOR_SAVE',
      line: 1,
      rule: 'R2b',
      targetId: 'a',
    });
    expect(saveNoTx.origin).toBe('R2b');
    expect(saveNoTx.message).toContain('Line 1 (R2b)');
    expect(saveNoTx.message).toContain('SAVE(a)');

    const saveNoTxFallback = formatDiagnostic({
      code: 'NO_ACTIVE_TRANSACTION_FOR_SAVE',
      line: 1,
      rule: 'R2b',
    });
    expect(saveNoTxFallback.message).toContain('SAVE(x)');

    const commitBlocked = formatDiagnostic({
      code: 'OPEN_SAVEPOINT_BLOCKS_COMMIT',
      line: 3,
      rule: 'R4',
    });
    expect(commitBlocked.origin).toBe('R4');
    expect(commitBlocked.message).toContain('Line 3 (R4)');

    const commitNoTx = formatDiagnostic({
      code: 'NO_ACTIVE_TRANSACTION_FOR_COMMIT',
      line: 1,
      rule: 'R5',
    });
    expect(commitNoTx.origin).toBe('R5');
    expect(commitNoTx.message).toContain('Line 1 (R5)');
    expect(commitNoTx.message).toContain('COMMIT');

    const rollbackMissing = formatDiagnostic({
      code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
      line: 5,
      rule: 'R12',
      targetId: 'b',
    });
    expect(rollbackMissing.origin).toBe('R12');
    expect(rollbackMissing.message).toContain('Line 5 (R12)');
    expect(rollbackMissing.message).toContain('S(b)');

    const rollbackMissingFallback = formatDiagnostic({
      code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
      line: 5,
      rule: 'R12',
    });
    expect(rollbackMissingFallback.message).toContain('target savepoint');

    const releaseMissing = formatDiagnostic({
      code: 'RELEASE_TARGET_NOT_IN_SCOPE',
      line: 4,
      rule: 'R13',
      targetId: 'c',
    });
    expect(releaseMissing.origin).toBe('R13');
    expect(releaseMissing.message).toContain('Line 4 (R13)');
    expect(releaseMissing.message).toContain('S(c)');

    const releaseMissingFallback = formatDiagnostic({
      code: 'RELEASE_TARGET_NOT_IN_SCOPE',
      line: 4,
      rule: 'R13',
    });
    expect(releaseMissingFallback.message).toContain('target savepoint');
  });
});

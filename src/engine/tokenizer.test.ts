import { describe, expect, it } from 'vitest';
import { SAVEPOINT_IDS } from './config.ts';
import { tokenize } from './tokenizer.ts';

describe('tokenize', () => {
  describe('Source §10.2 parser cases P01–P08', () => {
    it('P01: rejects SQL-style SAVEPOINT a with INVALID_STATEMENT_NOTATION', () => {
      const outcome = tokenize('SAVEPOINT a');
      expect(outcome.ok).toBe(false);
      if (outcome.ok) return;

      expect(outcome.diagnostics).toHaveLength(1);
      expect(outcome.diagnostics[0]).toMatchObject({
        line: 1,
        raw: 'SAVEPOINT a',
        code: 'INVALID_STATEMENT_NOTATION',
      });
    });

    it('P02: rejects out-of-set identifier SAVE(z) with UNSUPPORTED_SAVEPOINT_ID', () => {
      const outcome = tokenize('SAVE(z)');
      expect(outcome.ok).toBe(false);
      if (outcome.ok) return;

      expect(outcome.diagnostics).toHaveLength(1);
      expect(outcome.diagnostics[0]).toMatchObject({
        line: 1,
        raw: 'SAVE(z)',
        code: 'UNSUPPORTED_SAVEPOINT_ID',
      });
      expect(outcome.diagnostics[0].message).toContain(
        SAVEPOINT_IDS.join(', '),
      );
    });

    it('P03: rejects trailing semicolon COMMIT; with INVALID_STATEMENT_NOTATION', () => {
      const outcome = tokenize('COMMIT;');
      expect(outcome.ok).toBe(false);
      if (outcome.ok) return;

      expect(outcome.diagnostics).toHaveLength(1);
      expect(outcome.diagnostics[0]).toMatchObject({
        line: 1,
        raw: 'COMMIT;',
        code: 'INVALID_STATEMENT_NOTATION',
      });
    });

    it('P04: rejects empty identifier SAVE() with INVALID_STATEMENT_NOTATION', () => {
      const outcome = tokenize('SAVE()');
      expect(outcome.ok).toBe(false);
      if (outcome.ok) return;

      expect(outcome.diagnostics).toHaveLength(1);
      expect(outcome.diagnostics[0]).toMatchObject({
        line: 1,
        raw: 'SAVE()',
        code: 'INVALID_STATEMENT_NOTATION',
      });
    });

    it('P05: parses " BEGIN " while preserving physical line and raw line', () => {
      const outcome = tokenize(' BEGIN ');
      expect(outcome).toEqual({
        ok: true,
        operations: [{ kind: 'BEGIN', line: 1, index: 0, raw: ' BEGIN ' }],
      });
    });

    it('P06: skips blank lines and preserves physical line 4 for BEGIN', () => {
      const outcome = tokenize('\n\n\nBEGIN');
      expect(outcome).toEqual({
        ok: true,
        operations: [{ kind: 'BEGIN', line: 4, index: 0, raw: 'BEGIN' }],
      });
    });

    it('P07: rejects entire parse when malformed line follows valid BEGIN', () => {
      const outcome = tokenize('BEGIN\nSAVEPOINT a');
      expect(outcome.ok).toBe(false);
      if (outcome.ok) return;

      expect('operations' in outcome).toBe(false);
      expect(outcome.diagnostics).toHaveLength(1);
      expect(outcome.diagnostics[0]).toMatchObject({
        line: 2,
        raw: 'SAVEPOINT a',
        code: 'INVALID_STATEMENT_NOTATION',
      });
    });

    it('P08a: rejects lowercase begin with INVALID_STATEMENT_NOTATION', () => {
      const outcome = tokenize('begin');
      expect(outcome.ok).toBe(false);
      if (outcome.ok) return;

      expect(outcome.diagnostics[0]).toMatchObject({
        line: 1,
        raw: 'begin',
        code: 'INVALID_STATEMENT_NOTATION',
      });
    });

    it('P08b: rejects uppercase identifier SAVE(A) with UNSUPPORTED_SAVEPOINT_ID', () => {
      const outcome = tokenize('SAVE(A)');
      expect(outcome.ok).toBe(false);
      if (outcome.ok) return;

      expect(outcome.diagnostics[0]).toMatchObject({
        line: 1,
        raw: 'SAVE(A)',
        code: 'UNSUPPORTED_SAVEPOINT_ID',
      });
    });
  });

  describe('Grammar, whitespace, line endings, and diagnostics boundaries', () => {
    it('returns empty operations for empty and horizontal-whitespace-only sources', () => {
      expect(tokenize('')).toEqual({ ok: true, operations: [] });
      expect(tokenize('   \t\n\r\n\t  ')).toEqual({
        ok: true,
        operations: [],
      });
    });

    it('parses all five operations across ID = {a,b,c,d,e} with CRLF, LF, tabs, and no trailing newline', () => {
      const source = [
        '\t  BEGIN  \t',
        'SAVE(a)',
        'SAVE(b)',
        'ROLLBACK(c)',
        'RELEASE(d)',
        'SAVE(e)',
        'COMMIT',
      ].join('\r\n');

      const outcome = tokenize(source);
      expect(outcome).toEqual({
        ok: true,
        operations: [
          { kind: 'BEGIN', line: 1, index: 0, raw: '\t  BEGIN  \t' },
          { kind: 'SAVE', id: 'a', line: 2, index: 1, raw: 'SAVE(a)' },
          { kind: 'SAVE', id: 'b', line: 3, index: 2, raw: 'SAVE(b)' },
          { kind: 'ROLLBACK', id: 'c', line: 4, index: 3, raw: 'ROLLBACK(c)' },
          { kind: 'RELEASE', id: 'd', line: 5, index: 4, raw: 'RELEASE(d)' },
          { kind: 'SAVE', id: 'e', line: 6, index: 5, raw: 'SAVE(e)' },
          { kind: 'COMMIT', line: 7, index: 6, raw: 'COMMIT' },
        ],
      });
    });

    it('rejects non-approved whitespace and bare carriage returns strictly', () => {
      for (const invalid of ['\u00A0BEGIN', '\fBEGIN', 'BEGIN\rCOMMIT']) {
        const outcome = tokenize(invalid);
        expect(outcome.ok).toBe(false);
        if (!outcome.ok) {
          expect(outcome.diagnostics[0].code).toBe(
            'INVALID_STATEMENT_NOTATION',
          );
        }
      }
    });

    it('rejects spaces inside parentheses, adjacent commands, lowercase named keywords, and bad IDs', () => {
      const notationCases = [
        'SAVE( a )',
        'BEGIN COMMIT',
        'SAVE(a))',
        'save(a)',
        'BEGIN TRANSACTION',
      ];
      for (const line of notationCases) {
        const outcome = tokenize(line);
        expect(outcome.ok).toBe(false);
        if (!outcome.ok) {
          expect(outcome.diagnostics[0].code).toBe(
            'INVALID_STATEMENT_NOTATION',
          );
        }
      }

      for (const idCase of ['ROLLBACK(ab)', 'RELEASE(1)', 'SAVE(f)']) {
        const outcome = tokenize(idCase);
        expect(outcome.ok).toBe(false);
        if (!outcome.ok) {
          expect(outcome.diagnostics[0].code).toBe('UNSUPPORTED_SAVEPOINT_ID');
        }
      }
    });

    it('collects diagnostics across all malformed physical lines including line 4 after valid prefix', () => {
      const source = ['BEGIN', 'SAVE(a)', '', 'ROLLBACK(z)', 'COMMIT;'].join(
        '\n',
      );
      const outcome = tokenize(source);

      expect(outcome.ok).toBe(false);
      if (outcome.ok) return;

      expect(outcome.diagnostics).toHaveLength(2);
      expect(outcome.diagnostics[0]).toMatchObject({
        line: 4,
        raw: 'ROLLBACK(z)',
        code: 'UNSUPPORTED_SAVEPOINT_ID',
      });
      expect(outcome.diagnostics[0].message).toContain('Line 4');
      expect(outcome.diagnostics[1]).toMatchObject({
        line: 5,
        raw: 'COMMIT;',
        code: 'INVALID_STATEMENT_NOTATION',
      });
    });

    it('treats HTML/markup input safely as plain diagnostic text', () => {
      const raw = '<script>alert(1)</script>';
      const outcome = tokenize(raw);

      expect(outcome.ok).toBe(false);
      if (outcome.ok) return;

      expect(outcome.diagnostics[0]).toMatchObject({
        line: 1,
        raw,
        code: 'INVALID_STATEMENT_NOTATION',
      });
    });

    it('keeps diagnostics.ts and tokenizer.ts free of UI, DOM, timer, and network imports', () => {
      const engineSources = import.meta.glob<string>(
        ['./diagnostics.ts', './tokenizer.ts'],
        {
          query: '?raw',
          import: 'default',
          eager: true,
        },
      );
      const forbidden =
        /\b(react|zustand|monaco|gsap|window|document|fetch|setInterval|setTimeout)\b/i;

      expect(Object.keys(engineSources).sort()).toEqual([
        './diagnostics.ts',
        './tokenizer.ts',
      ]);

      for (const source of Object.values(engineSources)) {
        expect(source.length).toBeGreaterThan(0);
        expect(source).not.toMatch(forbidden);
      }
    });
  });
});

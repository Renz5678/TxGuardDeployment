import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  formatDiagnostic,
  tokenize,
  validate,
  type ValidationResult,
} from '../../engine/index.ts';
import { selectSimulationFrame } from '../../stores/simulationStore.ts';
import type { RunState } from '../../stores/types.ts';
import { GOLDEN_FIXTURE_BY_ID } from '../../test/fixtures/golden.ts';
import { ResultPanel } from './ResultPanel.tsx';

function runRealSource(source: string): ValidationResult {
  const parsed = tokenize(source);
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) {
    throw new Error('Expected valid source in test fixture.');
  }
  return validate(parsed.operations);
}

describe('ResultPanel', () => {
  it('shows not-yet-validated state for IDLE without fake acceptance or rejection', () => {
    render(
      <ResultPanel
        runState={{ status: 'IDLE' }}
        currentFrame={null}
        onFocusLine={vi.fn()}
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/not yet validated/i);
    expect(status).not.toHaveTextContent(/ACCEPTED/i);
    expect(status).not.toHaveTextContent(/REJECTED/i);
  });

  it('shows ACCEPTED CLOSED for real empty input (G01) and closed sequence (G08)', () => {
    const g01Result = runRealSource(GOLDEN_FIXTURE_BY_ID.G01.source);
    const g01RunState: RunState = { status: 'VALIDATED', result: g01Result };

    const { rerender } = render(
      <ResultPanel
        runState={g01RunState}
        currentFrame={selectSimulationFrame(g01RunState, 0)}
        onFocusLine={vi.fn()}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(/ACCEPTED · CLOSED/i);
    expect(screen.getByRole('status')).toHaveTextContent('[Z₀]');

    const g08Result = runRealSource(GOLDEN_FIXTURE_BY_ID.G08.source);
    const g08RunState: RunState = { status: 'VALIDATED', result: g08Result };
    rerender(
      <ResultPanel
        runState={g08RunState}
        currentFrame={selectSimulationFrame(
          g08RunState,
          g08Result.events.length,
        )}
        onFocusLine={vi.fn()}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(/6 operations/i);
    expect(screen.getByRole('status')).toHaveTextContent('[Z₀]');
  });

  it('shows ACCEPTED OPEN SCOPES as informational with singular and plural transaction/savepoint counts', () => {
    const g15Result = runRealSource(GOLDEN_FIXTURE_BY_ID.G15.source);
    const { rerender } = render(
      <ResultPanel
        runState={{ status: 'VALIDATED', result: g15Result }}
        currentFrame={null}
        onFocusLine={vi.fn()}
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/ACCEPTED · OPEN SCOPES/i);
    expect(status).toHaveTextContent(/1 open transaction/i);
    expect(status).toHaveTextContent(/1 open savepoint/i);
    expect(status).toHaveTextContent('[Z₀, B, S(a)]');
    expect(status).not.toHaveTextContent(/REJECTED/i);

    const pluralResult = runRealSource('BEGIN\nSAVE(a)\nBEGIN\nSAVE(b)');
    rerender(
      <ResultPanel
        runState={{ status: 'VALIDATED', result: pluralResult }}
        currentFrame={null}
        onFocusLine={vi.fn()}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(
      /2 open transactions/i,
    );
    expect(screen.getByRole('status')).toHaveTextContent(/2 open savepoints/i);
  });

  it('shows REJECTED rule, diagnostic message, remaining stack, and clickable line focus for G12, G04, and G06', async () => {
    const user = userEvent.setup();
    const onFocusLine = vi.fn();

    const g12Result = runRealSource(GOLDEN_FIXTURE_BY_ID.G12.source);
    const { rerender } = render(
      <ResultPanel
        runState={{ status: 'VALIDATED', result: g12Result }}
        currentFrame={null}
        onFocusLine={onFocusLine}
      />,
    );

    const expectedG12Message = formatDiagnostic({
      code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
      line: 5,
      rule: 'R12',
      targetId: 'a',
    }).message;
    expect(screen.getByRole('status')).toHaveTextContent(/REJECTED/i);
    expect(screen.getByRole('status')).toHaveTextContent('R12');
    expect(screen.getByRole('status')).toHaveTextContent(expectedG12Message);
    expect(screen.getByRole('status')).toHaveTextContent('[Z₀, B, S(a), B]');
    expect(screen.getByRole('status')).toHaveTextContent(
      /partial pops remain removed after rejection/i,
    );

    await user.click(screen.getByRole('button', { name: /Line 5/i }));
    expect(onFocusLine).toHaveBeenCalledWith(5);

    const g04Result = runRealSource(GOLDEN_FIXTURE_BY_ID.G04.source);
    rerender(
      <ResultPanel
        runState={{ status: 'VALIDATED', result: g04Result }}
        currentFrame={null}
        onFocusLine={onFocusLine}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('R2b');
    expect(screen.getByRole('status')).toHaveTextContent('SAVE(a)');

    const g06Result = runRealSource(GOLDEN_FIXTURE_BY_ID.G06.source);
    rerender(
      <ResultPanel
        runState={{ status: 'VALIDATED', result: g06Result }}
        currentFrame={null}
        onFocusLine={onFocusLine}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('R4');
    expect(screen.getByRole('status')).toHaveTextContent('[Z₀, B, S(a)]');
  });

  it('shows INPUT_ERROR from real tokenize diagnostics separately from DPDA rejection and focuses each line', async () => {
    const user = userEvent.setup();
    const onFocusLine = vi.fn();
    const parsed = tokenize('SAVEPOINT a\n\n\nSAVE(z)');
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }

    const runState: RunState = {
      status: 'INPUT_ERROR',
      diagnostics: parsed.diagnostics,
    };

    render(
      <ResultPanel
        runState={runState}
        currentFrame={null}
        onFocusLine={onFocusLine}
      />,
    );

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/INPUT ERROR/i);
    expect(status).toHaveTextContent(/DPDA validation did not run/i);
    expect(status).toHaveTextContent(parsed.diagnostics[0].message);
    expect(status).toHaveTextContent(parsed.diagnostics[1]?.message ?? '');

    await user.click(screen.getByRole('button', { name: /Line 1/i }));
    await user.click(screen.getByRole('button', { name: /Line 4/i }));
    expect(onFocusLine).toHaveBeenNthCalledWith(1, 1);
    expect(onFocusLine).toHaveBeenNthCalledWith(2, 4);
  });

  it('shows APPLICATION_LIMIT and SOFTWARE_ERROR clearly distinct from formal DPDA rejection', () => {
    const { rerender } = render(
      <ResultPanel
        runState={{
          status: 'APPLICATION_LIMIT',
          operationCount: 1001,
          limit: 1000,
          message:
            'Sequence has 1,001 operations, exceeding the 1,000-op demo cap.',
        }}
        currentFrame={null}
        onFocusLine={vi.fn()}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(/APPLICATION LIMIT/i);
    expect(screen.getByRole('status')).toHaveTextContent(/1,001/);
    expect(screen.getByRole('status')).toHaveTextContent(/1,000/);
    expect(screen.getByRole('status')).toHaveTextContent(
      /not a formal DPDA rejection/i,
    );

    rerender(
      <ResultPanel
        runState={{
          status: 'SOFTWARE_ERROR',
          message: 'Missing enabled transition on well-typed input.',
          detail: 'Unexpected DISABLED step in NORMAL state.',
        }}
        currentFrame={null}
        onFocusLine={vi.fn()}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(/SOFTWARE ERROR/i);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Missing enabled transition on well-typed input\./i,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      /Unexpected DISABLED step in NORMAL state\./i,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      /not a formal DPDA rejection/i,
    );
  });

  it('keeps overall REJECTED verdict distinct from an earlier selected playback frame', async () => {
    const user = userEvent.setup();
    const onFocusLine = vi.fn();

    const g12Result = runRealSource(GOLDEN_FIXTURE_BY_ID.G12.source);
    const runState: RunState = { status: 'VALIDATED', result: g12Result };
    const currentFrame = selectSimulationFrame(runState, 5);

    render(
      <ResultPanel
        runState={runState}
        currentFrame={currentFrame}
        onFocusLine={onFocusLine}
      />,
    );

    const framePanel = screen.getByRole('region', {
      name: /Selected playback frame/i,
    });
    expect(screen.getByRole('status')).toHaveTextContent(/REJECTED/i);
    expect(screen.getByRole('status')).toHaveTextContent('R12');
    expect(framePanel).toHaveTextContent(/Frame 5 of 7/i);
    expect(framePanel).toHaveTextContent('qRB(a)');
    expect(framePanel).toHaveTextContent('R6');

    const lineButtons = screen.getAllByRole('button', { name: /Line 5/i });
    expect(lineButtons).toHaveLength(2);
    await user.click(lineButtons[1]!);
    expect(onFocusLine).toHaveBeenCalledWith(5);
  });

  it('renders markup in diagnostics and software errors as literal text without HTML injection', () => {
    const payload = '<img src=x onerror=alert(1)>';
    const parsed = tokenize(payload);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }

    const { container, rerender } = render(
      <ResultPanel
        runState={{ status: 'INPUT_ERROR', diagnostics: parsed.diagnostics }}
        currentFrame={null}
        onFocusLine={vi.fn()}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(payload);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();

    rerender(
      <ResultPanel
        runState={{
          status: 'SOFTWARE_ERROR',
          message: payload,
          detail: payload,
        }}
        currentFrame={null}
        onFocusLine={vi.fn()}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(payload);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
  });
});

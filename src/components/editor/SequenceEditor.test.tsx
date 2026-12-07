import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tokenize, validate } from '../../engine/index.ts';
import type { ParseDiagnostic, RejectionInfo } from '../../engine/index.ts';
import { selectSimulationFrame } from '../../stores/simulationStore.ts';
import type { EditorFocusRequest, RunState } from '../../stores/types.ts';
import { GOLDEN_FIXTURE_BY_ID } from '../../test/fixtures/golden.ts';
import { ResultPanel } from '../results/ResultPanel.tsx';
import { SequenceEditor } from './SequenceEditor.tsx';

function EditorResultHarness({
  initialSource = '',
}: {
  initialSource?: string;
}) {
  const [source, setSource] = useState(initialSource);
  const [diagnostics, setDiagnostics] = useState<readonly ParseDiagnostic[]>(
    [],
  );
  const [runState, setRunState] = useState<RunState>({ status: 'IDLE' });
  const [rejection, setRejection] = useState<RejectionInfo | null>(null);
  const [selectedFrameIndex, setSelectedFrameIndex] = useState(0);
  const [focusRequest, setFocusRequest] = useState<EditorFocusRequest | null>(
    null,
  );

  const handleChangeSource = (nextSource: string) => {
    setSource(nextSource);
    setDiagnostics([]);
    setRunState({ status: 'IDLE' });
    setRejection(null);
    setSelectedFrameIndex(0);
  };

  const handleValidate = () => {
    const outcome = tokenize(source);
    if (!outcome.ok) {
      setDiagnostics(outcome.diagnostics);
      setRunState({ status: 'INPUT_ERROR', diagnostics: outcome.diagnostics });
      setRejection(null);
      setSelectedFrameIndex(0);
      return;
    }

    const result = validate(outcome.operations);
    setDiagnostics([]);
    setRunState({ status: 'VALIDATED', result });
    setRejection(result.status === 'REJECTED' ? result.rejection : null);
    setSelectedFrameIndex(result.events.length);
  };

  const handleFocusLine = (line: number) => {
    setFocusRequest((prev) => ({ line, nonce: (prev?.nonce ?? 0) + 1 }));
  };

  const currentFrame = selectSimulationFrame(runState, selectedFrameIndex);

  return (
    <div>
      <SequenceEditor
        source={source}
        activeLine={currentFrame?.activeLine ?? null}
        focusRequest={focusRequest}
        diagnostics={diagnostics}
        rejection={rejection}
        onChangeSource={handleChangeSource}
        onValidate={handleValidate}
      />
      <ResultPanel
        runState={runState}
        currentFrame={currentFrame}
        onFocusLine={handleFocusLine}
      />
    </div>
  );
}

describe('SequenceEditor real-engine workflows and accessibility (fallback mode in jsdom)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates G08 closed sequence through real tokenize and validate', async () => {
    const user = userEvent.setup();
    render(<EditorResultHarness />);

    const textbox = screen.getByRole('textbox', {
      name: /Transaction sequence editor/i,
    });
    await user.type(textbox, GOLDEN_FIXTURE_BY_ID.G08.source);
    await user.click(screen.getByRole('button', { name: /Validate/i }));

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/ACCEPTED · CLOSED/i);
    expect(status).toHaveTextContent(/6 operations/i);
    expect(status).toHaveTextContent('[Z₀]');

    const summary = screen.getByRole('region', {
      name: /Editor status summary/i,
    });
    expect(summary).toHaveTextContent(/6 lines/i);
    expect(summary).toHaveTextContent(/Active playback line: 6/i);
  });

  it('validates G15 open-scope sequence via Ctrl+Enter and empty source as closed', async () => {
    const user = userEvent.setup();
    render(<EditorResultHarness />);

    const textbox = screen.getByRole('textbox', {
      name: /Transaction sequence editor/i,
    });
    await user.click(textbox);
    await user.keyboard('{Control>}{Enter}{/Control}');

    expect(screen.getByRole('status')).toHaveTextContent(/ACCEPTED · CLOSED/i);
    expect(screen.getByRole('status')).toHaveTextContent('[Z₀]');
    expect(
      screen.getByRole('region', { name: /Editor status summary/i }),
    ).toHaveTextContent(/0 lines \(empty sequence\)/i);

    await user.type(textbox, GOLDEN_FIXTURE_BY_ID.G15.source);
    await user.keyboard('{Control>}{Enter}{/Control}');

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/ACCEPTED · OPEN SCOPES/i);
    expect(status).toHaveTextContent(
      /1 open transaction and 1 open savepoint/i,
    );
    expect(status).toHaveTextContent('[Z₀, B, S(a)]');
  });

  it('validates G12 rejection, displays stack and outside-Monaco summary, and focuses line repeatedly', async () => {
    const user = userEvent.setup();
    render(
      <EditorResultHarness initialSource={GOLDEN_FIXTURE_BY_ID.G12.source} />,
    );

    await user.click(screen.getByRole('button', { name: /Validate/i }));

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/REJECTED/i);
    expect(status).toHaveTextContent('R12');
    expect(status).toHaveTextContent('[Z₀, B, S(a), B]');

    const summary = screen.getByRole('region', {
      name: /Editor status summary/i,
    });
    expect(summary).toHaveTextContent(/Rejected at line 5 \(R12\)/i);

    const textbox = screen.getByRole('textbox', {
      name: /Transaction sequence editor/i,
    }) as HTMLTextAreaElement;
    const focusButtons = screen.getAllByRole('button', { name: /Line 5/i });
    await user.click(focusButtons[0]!);
    expect(textbox).toHaveFocus();
    expect(summary).toHaveTextContent(/Focused on line 5/i);

    await user.click(focusButtons[0]!);
    expect(textbox).toHaveFocus();
    expect(
      textbox.value.slice(textbox.selectionStart, textbox.selectionEnd),
    ).toBe('ROLLBACK(a)');
  });

  it('focuses diagnostic line without hijacking subsequent typing and clears stale errors on edit', async () => {
    const user = userEvent.setup();
    render(<EditorResultHarness />);

    const textbox = screen.getByRole('textbox', {
      name: /Transaction sequence editor/i,
    }) as HTMLTextAreaElement;
    await user.type(textbox, 'BEGIN\nSAVE(a)\n\nSAVE(z)');
    await user.click(screen.getByRole('button', { name: /Validate/i }));

    expect(screen.getByRole('status')).toHaveTextContent(/INPUT ERROR/i);
    expect(screen.getByRole('status')).toHaveTextContent('Line 4:');

    const summary = screen.getByRole('region', {
      name: /Editor status summary/i,
    });
    expect(summary).toHaveTextContent(/4 lines/i);
    expect(summary).toHaveTextContent(/1 input error/i);

    await user.click(screen.getByRole('button', { name: /Line 4/i }));
    expect(textbox).toHaveFocus();
    expect(
      textbox.value.slice(textbox.selectionStart, textbox.selectionEnd),
    ).toBe('SAVE(z)');

    // Move caret to line 1 end and type; focusRequest must not jump selection back to line 4.
    textbox.setSelectionRange(5, 5);
    await user.keyboard('{Enter}BEGIN');
    expect(screen.getByRole('status')).toHaveTextContent(/not yet validated/i);
    expect(textbox.value).toContain('BEGIN\nBEGIN\nSAVE(a)');
  });

  it('allows Tab and Shift+Tab to leave the editor without trapping keyboard focus', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <EditorResultHarness initialSource="BEGIN" />
        <button type="button">After editor</button>
      </div>,
    );

    const validateButton = screen.getByRole('button', { name: /Validate/i });
    const textbox = screen.getByRole('textbox', {
      name: /Transaction sequence editor/i,
    });
    const afterButton = screen.getByRole('button', { name: /After editor/i });

    textbox.focus();
    expect(textbox).toHaveFocus();

    await user.tab();
    expect(afterButton).toHaveFocus();

    await user.tab({ shift: true });
    expect(textbox).toHaveFocus();

    await user.tab({ shift: true });
    expect(validateButton).toHaveFocus();
  });

  it('clamps out-of-range and NaN focusRequest lines cleanly in fallback mode', () => {
    const { rerender } = render(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)'}
        activeLine={null}
        focusRequest={{ line: 0, nonce: 1 }}
        diagnostics={[]}
        rejection={null}
        onChangeSource={() => {}}
        onValidate={() => {}}
      />,
    );

    const textbox = screen.getByRole('textbox', {
      name: /Transaction sequence editor/i,
    }) as HTMLTextAreaElement;
    const summary = screen.getByRole('region', {
      name: /Editor status summary/i,
    });
    expect(
      textbox.value.slice(textbox.selectionStart, textbox.selectionEnd),
    ).toBe('BEGIN');
    expect(summary).toHaveTextContent('Focused on line 1.');

    rerender(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)'}
        activeLine={null}
        focusRequest={{ line: 999, nonce: 2 }}
        diagnostics={[]}
        rejection={null}
        onChangeSource={() => {}}
        onValidate={() => {}}
      />,
    );
    expect(
      textbox.value.slice(textbox.selectionStart, textbox.selectionEnd),
    ).toBe('SAVE(a)');
    expect(summary).toHaveTextContent('Focused on line 2.');
    expect(summary).not.toHaveTextContent('Focused on line 999.');

    rerender(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)'}
        activeLine={null}
        focusRequest={{ line: Number.NaN, nonce: 3 }}
        diagnostics={[]}
        rejection={null}
        onChangeSource={() => {}}
        onValidate={() => {}}
      />,
    );
    expect(
      textbox.value.slice(textbox.selectionStart, textbox.selectionEnd),
    ).toBe('BEGIN');
    expect(summary).toHaveTextContent('Focused on line 1.');
    expect(summary).not.toHaveTextContent('NaN');
  });

  it('renders markup text safely outside Monaco without HTML or script injection', async () => {
    const user = userEvent.setup();
    const payload = '<script>alert(1)</script>';
    const { container } = render(
      <EditorResultHarness initialSource={`BEGIN\n${payload}`} />,
    );

    await user.click(screen.getByRole('button', { name: /Validate/i }));

    const summary = screen.getByRole('region', {
      name: /Editor status summary/i,
    });
    expect(screen.getByRole('status')).toHaveTextContent(payload);
    expect(summary).toHaveTextContent(/1 input error/i);
    expect(container.querySelector('script')).toBeNull();
  });

  it('shows Command+Enter shortcut hint on macOS and validates with Meta+Enter', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    );
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('MacIntel');

    const user = userEvent.setup();
    render(
      <EditorResultHarness initialSource={GOLDEN_FIXTURE_BY_ID.G15.source} />,
    );

    expect(
      screen.getByText(
        /Tab \/ Shift\+Tab leaves the editor; Command\+Enter validates\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Ctrl\+Enter/)).toBeNull();

    const textbox = screen.getByRole('textbox', {
      name: /Transaction sequence editor/i,
    });
    await user.click(textbox);
    await user.keyboard('{Meta>}{Enter}{/Meta}');

    expect(screen.getByRole('status')).toHaveTextContent(
      /ACCEPTED · OPEN SCOPES/i,
    );
  });

  it('shows Ctrl+Enter shortcut hint on non-macOS platforms', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    );
    vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('Win32');

    render(<EditorResultHarness />);

    expect(
      screen.getByText(
        /Tab \/ Shift\+Tab leaves the editor; Ctrl\+Enter validates\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Command\+Enter/)).toBeNull();
  });

  it('mutes the outside-Monaco live region during active playback', () => {
    const { rerender } = render(
      <SequenceEditor
        source="BEGIN"
        activeLine={1}
        focusRequest={null}
        diagnostics={[]}
        rejection={null}
        onChangeSource={vi.fn()}
        onValidate={vi.fn()}
      />,
    );

    const summary = screen.getByRole('region', {
      name: /Editor status summary/i,
    });
    expect(summary).toHaveAttribute('aria-live', 'polite');

    rerender(
      <SequenceEditor
        source="BEGIN"
        activeLine={1}
        focusRequest={null}
        diagnostics={[]}
        rejection={null}
        onChangeSource={vi.fn()}
        onValidate={vi.fn()}
        isPlaying
      />,
    );
    expect(summary).toHaveAttribute('aria-live', 'off');
  });
});

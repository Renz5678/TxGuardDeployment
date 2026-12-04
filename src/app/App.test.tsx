/**
 * Integration tests for the synchronized TxGuard Studio workspace (T10).
 * Uses real tokenize, validate, Zustand simulationStore, and T06-T09 panels.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXAMPLES } from '../data/examples.ts';
import { MAX_OPERATIONS_LIMIT, tokenize } from '../engine/index.ts';
import { createSimulationStore } from '../stores/simulationStore.ts';
import { App } from './App.tsx';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function getSectionByHeading(name: RegExp): HTMLElement {
  const heading = screen.getByRole('heading', { name });
  const section = heading.closest('section');
  if (section === null) {
    throw new Error(`Expected section wrapper for heading matching ${name}.`);
  }
  return section;
}

function getButtonAt(
  buttons: readonly HTMLElement[],
  index: number,
): HTMLElement {
  const button = buttons[index];
  if (button === undefined) {
    throw new Error(`Expected button at index ${index}.`);
  }
  return button;
}

describe('App workspace integration (T10)', () => {
  it('mounts with idle state, curated examples, empty stack, and all 15 formal rules', () => {
    const store = createSimulationStore();
    render(<App store={store} />);

    expect(
      screen.getByRole('heading', { level: 1, name: /TxGuard Studio/i }),
    ).toBeInTheDocument();

    const selector = screen.getByLabelText(/Example sequence/i);
    expect(selector).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Load example/i }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('textbox', { name: /^Transaction sequence editor$/i }),
    ).toHaveValue('');

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/Not yet validated/i);
    expect(status).not.toHaveTextContent(/ACCEPTED/i);
    expect(status).not.toHaveTextContent(/REJECTED/i);

    const playbackGroup = screen.getByRole('group', {
      name: /Playback controls/i,
    });
    expect(playbackGroup).toHaveTextContent(/No active run/i);

    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      /State:\s*Idle/i,
    );
    expect(screen.getByTestId('active-rule-summary')).toHaveTextContent(
      /Rule:\s*None/i,
    );

    const stackSection = getSectionByHeading(/Frame stack/i);
    expect(stackSection).toHaveTextContent('Bottom → Top: [Z₀]');

    const traceSection = getSectionByHeading(/Transition trace/i);
    expect(traceSection).toHaveTextContent(/No transition events recorded/i);

    const rulesTable = within(
      getSectionByHeading(/Formal Transition Rules/i),
    ).getByRole('table');
    expect(rulesTable.querySelectorAll('tbody tr')).toHaveLength(15);
  });

  it('synchronizes G08 workflow across editor, result, playback, diagram, stack, trace, and rules', async () => {
    const user = userEvent.setup();
    const store = createSimulationStore();
    render(<App store={store} />);

    await user.selectOptions(screen.getByLabelText(/Example sequence/i), 'G08');
    await user.click(screen.getByRole('button', { name: /Load example/i }));
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/ACCEPTED · CLOSED/i);
    expect(status).toHaveTextContent(/6 operations · 9 transitions/i);

    const framePanel = screen.getByRole('region', {
      name: /Selected playback frame/i,
    });
    expect(framePanel).toHaveTextContent('Frame 0 of 9');
    expect(framePanel).toHaveTextContent('q₀');
    expect(framePanel).toHaveTextContent('[Z₀]');

    // Step across statements 1..3 with Next statement, then enter the R6/R9 rollback search via Next transition.
    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next transition/i }));
    await user.click(screen.getByRole('button', { name: /Next transition/i }));

    // Frame 5: R9 (qRB(a), ε move, Line 4, stack [Z₀, B, S(a)]).
    expect(status).toHaveTextContent(/ACCEPTED · CLOSED/i);
    expect(framePanel).toHaveTextContent('Frame 5 of 9');
    expect(framePanel).toHaveTextContent('qRB(a)');
    expect(framePanel).toHaveTextContent('R9');
    expect(framePanel).toHaveTextContent('Line 4');

    const editorSummary = screen.getByRole('region', {
      name: /Editor status summary/i,
    });
    expect(editorSummary).toHaveTextContent('Active playback line: 4.');

    const diagramSection = getSectionByHeading(/DPDA State Diagram/i);
    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: qRB(a)',
    );
    expect(screen.getByTestId('active-rule-summary')).toHaveTextContent(
      'Rule: R9',
    );
    expect(
      diagramSection.querySelector('[data-state-node="ROLLBACK_SEARCH"]'),
    ).toHaveAttribute('data-active', 'true');
    expect(diagramSection.querySelector('[data-rule="R9"]')).toHaveAttribute(
      'data-active',
      'true',
    );

    const stackSection = getSectionByHeading(/Frame stack/i);
    expect(stackSection).toHaveTextContent('Bottom → Top: [Z₀, B, S(a)]');
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Popped S(b) from the stack (R9).',
    );

    const traceSection = getSectionByHeading(/Transition trace/i);
    const traceButtons = within(traceSection).getAllByRole('button');
    expect(traceButtons).toHaveLength(9);
    expect(traceButtons[4]).toHaveAttribute('aria-current', 'step');
    expect(traceButtons[4]).toHaveTextContent('#5');
    expect(traceButtons[4]).toHaveTextContent('R9');

    const rulesSection = getSectionByHeading(/Formal Transition Rules/i);
    const r9Row = rulesSection.querySelector('tr[data-rule="R9"]');
    expect(r9Row).toHaveAttribute('data-active', 'true');
    expect(r9Row).toHaveAttribute('aria-current', 'step');

    // Seek directly to Frame 6 (R8: qRB(a) -> q₀) and verify concrete search target stays visible in StateDiagram.
    await user.click(getButtonAt(traceButtons, 5));
    expect(framePanel).toHaveTextContent('Frame 6 of 9');
    expect(framePanel).toHaveTextContent('q₀');
    expect(framePanel).toHaveTextContent('R8');
    expect(screen.getByTestId('active-rule-summary')).toHaveTextContent(
      'Rule: R8',
    );
    expect(diagramSection.querySelector('[data-rule="R8"]')).toHaveTextContent(
      'R8: ε, S(a) → Retain',
    );
    expect(traceButtons[5]).toHaveAttribute('aria-current', 'step');

    // Previous -> Frame 5, Reset -> Frame 0.
    await user.click(screen.getByRole('button', { name: /Previous/i }));
    expect(framePanel).toHaveTextContent('Frame 5 of 9');

    await user.click(screen.getByRole('button', { name: /Reset/i }));
    expect(framePanel).toHaveTextContent('Frame 0 of 9');
    expect(framePanel).toHaveTextContent('q₀');
    expect(stackSection).toHaveTextContent('Bottom → Top: [Z₀]');
  });

  it('keeps overall G12 rejection distinct from Frame 0, syncs R12 partial pops, and focuses line 5', async () => {
    const user = userEvent.setup();
    const store = createSimulationStore();
    render(<App store={store} />);

    await user.selectOptions(screen.getByLabelText(/Example sequence/i), 'G12');
    await user.click(screen.getByRole('button', { name: /Load example/i }));
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/REJECTED/i);
    expect(status).toHaveTextContent('R12');
    expect(status).toHaveTextContent('[Z₀, B, S(a), B]');
    expect(status).toHaveTextContent(/partial pops remain removed/i);

    const framePanel = screen.getByRole('region', {
      name: /Selected playback frame/i,
    });
    expect(framePanel).toHaveTextContent('Frame 0 of 7');
    expect(framePanel).toHaveTextContent('q₀');

    const traceSection = getSectionByHeading(/Transition trace/i);
    const traceButtons = within(traceSection).getAllByRole('button');
    await user.click(getButtonAt(traceButtons, 6));

    expect(framePanel).toHaveTextContent('Frame 7 of 7');
    expect(framePanel).toHaveTextContent('qreject');
    expect(framePanel).toHaveTextContent('R12');

    const diagramSection = getSectionByHeading(/DPDA State Diagram/i);
    expect(
      diagramSection.querySelector('[data-state-node="REJECT"]'),
    ).toHaveAttribute('data-active', 'true');
    expect(diagramSection.querySelector('[data-rule="R12"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    expect(
      diagramSection.querySelector('[data-state-node="ROLLBACK_SEARCH"]'),
    ).toHaveTextContent('qRB(a)');

    expect(getSectionByHeading(/Frame stack/i)).toHaveTextContent(
      'Bottom → Top: [Z₀, B, S(a), B]',
    );
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Rejected at B (R12); partial pops remain removed.',
    );

    const rulesSection = getSectionByHeading(/Formal Transition Rules/i);
    expect(rulesSection.querySelector('tr[data-rule="R12"]')).toHaveAttribute(
      'data-active',
      'true',
    );

    await user.click(within(status).getByRole('button', { name: /Line 5/i }));
    expect(
      screen.getByRole('region', { name: /Editor status summary/i }),
    ).toHaveTextContent('Focused on line 5.');
  });

  it('validates empty source (G01) as ACCEPTED CLOSED at Frame 0 / 0 with disabled stepping', async () => {
    const user = userEvent.setup();
    const store = createSimulationStore();
    render(<App store={store} />);

    await user.click(screen.getByRole('button', { name: /^Validate$/i }));

    expect(screen.getByRole('status')).toHaveTextContent(/ACCEPTED · CLOSED/i);
    expect(
      screen.getByRole('group', { name: /Playback controls/i }),
    ).toHaveTextContent('Frame 0 / 0');
    expect(
      screen.getByRole('button', { name: /Next transition/i }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: /Play/i })).toBeDisabled();
    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: q₀',
    );
    expect(getSectionByHeading(/Frame stack/i)).toHaveTextContent(
      'Bottom → Top: [Z₀]',
    );
    expect(getSectionByHeading(/Transition trace/i)).toHaveTextContent(
      /No transition events recorded/i,
    );
  });

  it('reports INPUT ERROR on parse failure after valid lines and renders literal markup safely as text', async () => {
    const user = userEvent.setup();
    const store = createSimulationStore();
    render(<App store={store} />);

    const scriptCountBefore = document.querySelectorAll('script').length;
    const editor = screen.getByRole('textbox', {
      name: /^Transaction sequence editor$/i,
    });
    await user.type(editor, 'BEGIN\nSAVE(a)\n<script>alert(1)</script>');
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/INPUT ERROR/i);
    expect(status).toHaveTextContent(/line 3/i);
    expect(status).toHaveTextContent('<script>alert(1)</script>');
    expect(status).not.toHaveTextContent(/REJECTED/i);
    expect(document.querySelectorAll('script')).toHaveLength(scriptCountBefore);

    expect(getSectionByHeading(/Transition trace/i)).toHaveTextContent(
      /No transition events recorded/i,
    );

    await user.click(within(status).getByRole('button', { name: /Line 3/i }));
    expect(
      screen.getByRole('region', { name: /Editor status summary/i }),
    ).toHaveTextContent('Focused on line 3.');
  });

  it('stops playback and clears stale results on edit, example load, and unmount', () => {
    vi.useFakeTimers();
    const store = createSimulationStore(undefined, { playbackIntervalMs: 100 });
    const { unmount } = render(<App store={store} />);

    const selector = screen.getByLabelText(/Example sequence/i);
    const loadButton = screen.getByRole('button', { name: /Load example/i });
    const validateButton = screen.getByRole('button', { name: /^Validate$/i });
    const editor = screen.getByRole('textbox', {
      name: /^Transaction sequence editor$/i,
    });

    // 1. Edit during playback stops timer and clears run.
    fireEvent.change(selector, { target: { value: 'G08' } });
    fireEvent.click(loadButton);
    fireEvent.click(validateButton);
    fireEvent.click(screen.getByRole('button', { name: /^Play$/i }));

    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(store.getState().selectedFrameIndex).toBe(2);
    expect(store.getState().isPlaying).toBe(true);

    fireEvent.change(editor, { target: { value: 'BEGIN' } });

    expect(store.getState().isPlaying).toBe(false);
    expect(store.getState().runState.status).toBe('IDLE');
    expect(screen.getByRole('status')).toHaveTextContent(/Not yet validated/i);
    expect(getSectionByHeading(/Transition trace/i)).toHaveTextContent(
      /No transition events recorded/i,
    );

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(store.getState().selectedFrameIndex).toBe(0);

    // 2. Loading another example during playback stops timer and resets result.
    fireEvent.click(loadButton);
    fireEvent.click(validateButton);
    fireEvent.click(screen.getByRole('button', { name: /^Play$/i }));
    expect(store.getState().isPlaying).toBe(true);

    fireEvent.change(selector, { target: { value: 'G06' } });
    fireEvent.click(loadButton);

    expect(store.getState().isPlaying).toBe(false);
    expect(store.getState().runState.status).toBe('IDLE');
    expect(editor).toHaveValue(
      EXAMPLES.find((item) => item.id === 'G06')?.source ?? '',
    );

    // 3. Unmounting disposes active playback interval timer cleanly.
    fireEvent.click(validateButton);
    fireEvent.click(screen.getByRole('button', { name: /^Play$/i }));
    expect(store.getState().isPlaying).toBe(true);

    unmount();
    expect(store.getState().isPlaying).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    const frameAtUnmount = store.getState().selectedFrameIndex;
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(store.getState().selectedFrameIndex).toBe(frameAtUnmount);
  });

  it('keeps APPLICATION LIMIT and SOFTWARE ERROR distinct from formal DPDA verdicts', async () => {
    const user = userEvent.setup();
    const limitStore = createSimulationStore();
    const { rerender } = render(<App store={limitStore} />);

    act(() => {
      limitStore.getState().setSource(
        Array(MAX_OPERATIONS_LIMIT + 1)
          .fill('BEGIN')
          .join('\n'),
      );
    });
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));

    const limitStatus = screen.getByRole('status');
    expect(limitStatus).toHaveTextContent(/APPLICATION LIMIT/i);
    expect(limitStatus).toHaveTextContent('1,001 / 1,000 ops');
    expect(limitStatus).toHaveTextContent(/not a formal DPDA rejection/i);
    expect(limitStatus).not.toHaveTextContent(/REJECTED/i);

    // Store SOFTWARE ERROR when validator throws.
    const crashingEngineStore = createSimulationStore({
      tokenize,
      validate: () => {
        throw new Error('Simulated invariant crash');
      },
    });
    rerender(<App store={crashingEngineStore} />);

    act(() => {
      crashingEngineStore.getState().setSource('BEGIN');
    });
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));

    const crashStatus = screen.getByRole('status');
    expect(crashStatus).toHaveTextContent(/SOFTWARE ERROR/i);
    expect(crashStatus).toHaveTextContent('Simulated invariant crash');
    expect(crashStatus).toHaveTextContent(/not a formal DPDA rejection/i);
    expect(crashStatus).not.toHaveTextContent(/ACCEPTED/i);
    expect(crashStatus).not.toHaveTextContent(/REJECTED/i);

    // Render ErrorBoundary SOFTWARE ERROR when UI store subscription fails.
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const brokenStore: typeof limitStore = Object.assign(
      (): never => {
        throw new Error('Unexpected UI render crash');
      },
      {
        getState: limitStore.getState,
        getInitialState: limitStore.getInitialState,
        setState: limitStore.setState,
        subscribe: limitStore.subscribe,
      },
    );

    try {
      rerender(<App store={brokenStore} />);
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(/SOFTWARE ERROR/i);
      expect(alert).toHaveTextContent('Unexpected UI render crash');
      expect(alert).toHaveTextContent(/not a formal DPDA rejection/i);
      expect(
        within(alert).getByRole('button', { name: /Reset workspace/i }),
      ).toBeInTheDocument();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('navigates a 100-statement sequence smoothly with synchronized frame parity', async () => {
    const user = userEvent.setup();
    const store = createSimulationStore();
    render(<App store={store} />);

    const cycle = ['BEGIN', 'SAVE(a)', 'RELEASE(a)', 'COMMIT'];
    const hundredStatements = Array.from({ length: 25 }, () => cycle)
      .flat()
      .join('\n');

    act(() => {
      store.getState().setSource(hundredStatements);
    });

    const startMs = performance.now();
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/ACCEPTED · CLOSED/i);
    expect(status).toHaveTextContent(/100 operations · 125 transitions/i);

    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    // Frame 4: end of line 3 (RELEASE(a) -> R10 -> q₀, [Z₀, B]).
    const framePanel = screen.getByRole('region', {
      name: /Selected playback frame/i,
    });
    expect(framePanel).toHaveTextContent('Frame 4 of 125');
    expect(framePanel).toHaveTextContent('R10');
    expect(getSectionByHeading(/Frame stack/i)).toHaveTextContent(
      'Bottom → Top: [Z₀, B]',
    );

    const traceSection = getSectionByHeading(/Transition trace/i);
    const traceButtons = within(traceSection).getAllByRole('button');
    expect(traceButtons).toHaveLength(125);

    await user.click(getButtonAt(traceButtons, 62));
    expect(framePanel).toHaveTextContent('Frame 63 of 125');
    const validatedState = store.getState().runState;
    const line63 =
      validatedState.status === 'VALIDATED'
        ? validatedState.result.events[62]?.triggeringLine
        : 0;
    expect(
      screen.getByRole('region', { name: /Editor status summary/i }),
    ).toHaveTextContent(`Active playback line: ${line63}.`);

    await user.click(getButtonAt(traceButtons, 124));
    expect(framePanel).toHaveTextContent('Frame 125 of 125');
    expect(getSectionByHeading(/Frame stack/i)).toHaveTextContent(
      'Bottom → Top: [Z₀]',
    );

    await user.click(screen.getByRole('button', { name: /Previous/i }));
    expect(framePanel).toHaveTextContent('Frame 124 of 125');

    await user.click(screen.getByRole('button', { name: /Reset/i }));
    expect(framePanel).toHaveTextContent('Frame 0 of 125');
    const elapsedMs = performance.now() - startMs;

    expect(elapsedMs).toBeLessThan(10_000);
  });
});

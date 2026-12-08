import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import gsap from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXAMPLES } from '../data/examples.ts';
import { MAX_OPERATIONS_LIMIT, tokenize } from '../engine/index.ts';
import { createSimulationStore } from '../stores/simulationStore.ts';
import { App } from './App.tsx';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  gsap.globalTimeline.clear();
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
  it('mounts with idle state, focusable landmarks, curated examples, empty stack, and all 15 formal rules', () => {
    const store = createSimulationStore();
    const { container } = render(<App store={store} />);

    expect(
      screen.getByRole('heading', { level: 1, name: /^TxGuard Studio$/i }),
    ).toBeInTheDocument();

    const brandMark = screen.getByTestId('txguard-brand-mark');
    expect(brandMark).toBeInTheDocument();
    expect(brandMark).toHaveAttribute('aria-hidden', 'true');

    for (const id of [
      'main-workspace',
      'examples-section',
      'formal-rules-section',
      'about-section',
    ]) {
      expect(container.querySelector(`#${id}`)).toHaveAttribute(
        'tabindex',
        '-1',
      );
    }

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

    const studioGrid = screen.getByTestId('studio-grid');
    expect(studioGrid).toHaveAttribute('data-show-dpda', 'false');
    expect(studioGrid).toHaveAttribute('data-show-trace', 'false');
    expect(
      screen.queryByRole('heading', { name: /DPDA State Diagram/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('heading', { name: /Transition trace/i }),
    ).toBeNull();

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

    await user.click(screen.getByRole('button', { name: /Inspect in DPDA/i }));
    await user.click(screen.getByRole('button', { name: /Open Trace/i }));

    const framePanel = screen.getByRole('region', {
      name: /Selected playback frame/i,
    });
    expect(framePanel).toHaveTextContent('Frame 0 of 9');
    expect(framePanel).toHaveTextContent('q₀');
    expect(framePanel).toHaveTextContent('[Z₀]');

    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next transition/i }));
    await user.click(screen.getByRole('button', { name: /Next transition/i }));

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
    await user.click(screen.getByRole('button', { name: /Inspect in DPDA/i }));
    await user.click(screen.getByRole('button', { name: /Open Trace/i }));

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
    await user.click(screen.getByRole('button', { name: /Inspect in DPDA/i }));
    await user.click(screen.getByRole('button', { name: /Open Trace/i }));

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

    await user.click(screen.getByRole('button', { name: /^Trace/i }));
    expect(getSectionByHeading(/Transition trace/i)).toHaveTextContent(
      /No transition events recorded/i,
    );

    await user.click(within(status).getByRole('button', { name: /Line 3/i }));
    expect(
      screen.getByRole('region', { name: /Editor status summary/i }),
    ).toHaveTextContent('Focused on line 3.');
  });

  it('syncs example selector with programmatic store loads while keeping manual picker choices', async () => {
    const user = userEvent.setup();
    const store = createSimulationStore();
    render(<App store={store} />);

    const selector = screen.getByLabelText(/Example sequence/i);
    const g09 = EXAMPLES.find((item) => item.id === 'G09');
    if (g09 === undefined) {
      throw new Error('Missing G09 example.');
    }

    act(() => {
      store.getState().loadExample(g09);
    });
    expect(selector).toHaveValue('G09');

    await user.type(
      screen.getByRole('textbox', { name: /^Transaction sequence editor$/i }),
      '\nCOMMIT',
    );
    expect(selector).toHaveValue('G09');

    act(() => {
      store.getState().loadExample(g09);
    });
    await user.selectOptions(selector, 'G12');
    expect(selector).toHaveValue('G12');

    act(() => {
      store.getState().loadExample(g09);
    });
    expect(selector).toHaveValue('G09');

    await user.type(
      screen.getByRole('textbox', { name: /^Transaction sequence editor$/i }),
      '\nBEGIN',
    );
    expect(selector).toHaveValue('G09');
  });

  it('keeps manual example selection on Validate or Reset from IDLE and syncs on store prop swap', async () => {
    const user = userEvent.setup();
    const storeA = createSimulationStore();
    const { rerender } = render(<App store={storeA} />);

    const selector = screen.getByLabelText(/Example sequence/i);
    await user.click(screen.getByRole('button', { name: /Load example/i }));
    await user.selectOptions(selector, 'G12');
    act(() => {
      storeA.getState().onReset();
    });
    expect(selector).toHaveValue('G12');
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));
    expect(selector).toHaveValue('G12');

    const storeB = createSimulationStore();
    const g12 = EXAMPLES.find((item) => item.id === 'G12');
    if (g12 === undefined) {
      throw new Error('Missing G12 example.');
    }
    act(() => {
      storeB.getState().loadExample(g12);
    });
    rerender(<App store={storeB} />);
    expect(screen.getByLabelText(/Example sequence/i)).toHaveValue('G12');
  });

  it('syncs example picker cleanly when a store reloads an example right before a store prop swap', async () => {
    const g08 = EXAMPLES.find((item) => item.id === 'G08');
    const g12 = EXAMPLES.find((item) => item.id === 'G12');
    if (g08 === undefined || g12 === undefined) {
      throw new Error('Missing G08 or G12 example.');
    }

    const storeA = createSimulationStore();
    const storeB = createSimulationStore();
    storeA.getState().loadExample(g08);
    storeA.getState().validateSource();
    storeB.getState().loadExample(g12);

    const { rerender } = render(<App store={storeA} />);

    // Queue microtask from storeA VALIDATED -> IDLE reload, then swap store before draining.
    act(() => {
      storeA.getState().loadExample(g08);
      rerender(<App store={storeB} />);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByLabelText(/Example sequence/i)).toHaveValue('G12');
  });

  it('stops playback and clears stale results on edit, example load, and unmount', () => {
    vi.useFakeTimers();
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');

    const store = createSimulationStore(undefined, { playbackIntervalMs: 100 });
    const { unmount } = render(<App store={store} />);

    const selector = screen.getByLabelText(/Example sequence/i);
    const loadButton = screen.getByRole('button', { name: /Load example/i });
    const validateButton = screen.getByRole('button', { name: /^Validate$/i });
    const editor = screen.getByRole('textbox', {
      name: /^Transaction sequence editor$/i,
    });

    fireEvent.change(selector, { target: { value: 'G08' } });
    fireEvent.click(loadButton);
    fireEvent.click(validateButton);
    fireEvent.click(screen.getByRole('button', { name: /^DPDA$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Trace/i }));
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

    fireEvent.click(validateButton);
    fireEvent.click(screen.getByRole('button', { name: /^Play$/i }));
    expect(store.getState().isPlaying).toBe(true);
    const activeTimerId =
      setIntervalSpy.mock.results[setIntervalSpy.mock.results.length - 1]
        ?.value;

    unmount();
    expect(store.getState().isPlaying).toBe(false);
    expect(clearIntervalSpy).toHaveBeenCalledWith(activeTimerId);
    expect(gsap.globalTimeline.getChildren()).toHaveLength(0);

    const frameAtUnmount = store.getState().selectedFrameIndex;
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(store.getState().selectedFrameIndex).toBe(frameAtUnmount);
  });

  it('keeps APPLICATION LIMIT and SOFTWARE ERROR distinct and recovers via ErrorBoundary reset', async () => {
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

    const crashingEngineStore = createSimulationStore({
      tokenize,
      validate: () => {
        throw new Error('Simulated invariant crash');
      },
    });
    rerender(<App store={crashingEngineStore} />);

    await user.type(
      screen.getByRole('textbox', { name: /^Transaction sequence editor$/i }),
      'BEGIN',
    );
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));

    const crashStatus = screen.getByRole('status');
    expect(crashStatus).toHaveTextContent(/SOFTWARE ERROR/i);
    expect(crashStatus).toHaveTextContent('Simulated invariant crash');
    expect(crashStatus).toHaveTextContent(/not a formal DPDA rejection/i);
    expect(crashStatus).not.toHaveTextContent(/ACCEPTED/i);
    expect(crashStatus).not.toHaveTextContent(/REJECTED/i);

    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    let shouldCrash = true;
    const flakyStore: typeof limitStore = Object.assign(
      ((
        selector?: (state: ReturnType<typeof limitStore.getState>) => unknown,
      ) => {
        if (shouldCrash) {
          throw new Error('Unexpected UI render crash');
        }
        return selector === undefined ? limitStore() : limitStore(selector);
      }) as typeof limitStore,
      {
        getState: limitStore.getState,
        getInitialState: limitStore.getInitialState,
        setState: limitStore.setState,
        subscribe: limitStore.subscribe,
      },
    );

    try {
      rerender(<App store={flakyStore} />);
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(/SOFTWARE ERROR/i);
      expect(alert).toHaveTextContent('Unexpected UI render crash');
      expect(alert).toHaveTextContent(/not a formal DPDA rejection/i);

      shouldCrash = false;
      await user.click(
        within(alert).getByRole('button', { name: /Reset workspace/i }),
      );
      expect(limitStore.getState().source).toBe('');
      expect(
        screen.getByRole('heading', { level: 1, name: /TxGuard Studio/i }),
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
    await user.click(screen.getByRole('button', { name: /Inspect in DPDA/i }));
    await user.click(screen.getByRole('button', { name: /Open Trace/i }));

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/ACCEPTED · CLOSED/i);
    expect(status).toHaveTextContent(/100 operations · 125 transitions/i);

    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next statement/i }));
    await user.click(screen.getByRole('button', { name: /Next statement/i }));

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
  }, 15_000);

  it('mutes non-playback live regions during Play and restores polite updates on Pause', async () => {
    const user = userEvent.setup();
    const store = createSimulationStore(undefined, {
      playbackIntervalMs: 5_000,
    });
    render(<App store={store} />);

    await user.selectOptions(screen.getByLabelText(/Example sequence/i), 'G08');
    await user.click(screen.getByRole('button', { name: /Load example/i }));
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));
    await user.click(screen.getByRole('button', { name: /Inspect in DPDA/i }));

    const playbackFrameLive = within(
      screen.getByRole('group', { name: /Playback controls/i }),
    ).getByText('Frame 0 / 9');
    const editorSummaryLive = screen.getByRole('region', {
      name: /Editor status summary/i,
    });
    const diagramSummaryLive = screen
      .getByTestId('active-state-summary')
      .closest('[aria-live]');
    const rulesLive = within(
      getSectionByHeading(/Formal Transition Rules/i),
    ).getByText(/Active rule:/i);

    expect(playbackFrameLive).toHaveAttribute('aria-live', 'polite');
    expect(editorSummaryLive).toHaveAttribute('aria-live', 'polite');
    expect(diagramSummaryLive).toHaveAttribute('aria-live', 'polite');
    expect(rulesLive).toHaveAttribute('aria-live', 'polite');

    await user.click(screen.getByRole('button', { name: /^Play$/i }));

    expect(playbackFrameLive).toHaveAttribute('aria-live', 'off');
    expect(editorSummaryLive).toHaveAttribute('aria-live', 'off');
    expect(diagramSummaryLive).toHaveAttribute('aria-live', 'off');
    expect(rulesLive).toHaveAttribute('aria-live', 'off');

    await user.click(screen.getByRole('button', { name: /^Pause$/i }));

    expect(playbackFrameLive).toHaveAttribute('aria-live', 'polite');
    expect(editorSummaryLive).toHaveAttribute('aria-live', 'polite');
    expect(diagramSummaryLive).toHaveAttribute('aria-live', 'polite');
    expect(rulesLive).toHaveAttribute('aria-live', 'polite');
  });

  it('omits partial-pop claims across ResultPanel, StackView, and TransitionTrace for zero-pop G17 (R12)', async () => {
    const user = userEvent.setup();
    const store = createSimulationStore();
    render(<App store={store} />);

    await user.type(
      screen.getByRole('textbox', { name: /^Transaction sequence editor$/i }),
      'ROLLBACK(a)',
    );
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));
    await user.click(screen.getByRole('button', { name: /Inspect in DPDA/i }));
    await user.click(screen.getByRole('button', { name: /Open Trace/i }));

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/REJECTED/i);
    expect(status).toHaveTextContent('R12');
    expect(status).not.toHaveTextContent(/partial pops/i);

    const traceSection = getSectionByHeading(/Transition trace/i);
    const traceButtons = within(traceSection).getAllByRole('button');
    await user.click(getButtonAt(traceButtons, 1));

    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Rejected at Z₀ (R12); stack preserved.',
    );
    expect(screen.getByTestId('stack-feedback')).not.toHaveTextContent(
      /partial pops/i,
    );
    expect(traceSection).toHaveTextContent(
      'Rejected via ε move at Z₀: S(a) was not found in the current scope.',
    );
    expect(traceSection).not.toHaveTextContent(/prior pops remain removed/i);
  });

  it('toggles optional DPDA and Trace panels and expands/restores the diagram cleanly', async () => {
    const user = userEvent.setup();
    const store = createSimulationStore();
    render(<App store={store} />);

    const studioGrid = screen.getByTestId('studio-grid');
    const dpdaToggle = screen.getByRole('button', { name: /^DPDA$/i });
    const traceToggle = screen.getByRole('button', { name: /^Trace/i });

    expect(studioGrid).toHaveAttribute('data-show-dpda', 'false');
    expect(studioGrid).toHaveAttribute('data-show-trace', 'false');
    expect(studioGrid).toHaveAttribute('data-diagram-expanded', 'false');
    expect(dpdaToggle).toHaveAttribute('aria-pressed', 'false');
    expect(traceToggle).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen.queryByRole('heading', { name: /DPDA State Diagram/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('heading', { name: /Transition trace/i }),
    ).toBeNull();

    await user.click(dpdaToggle);
    expect(studioGrid).toHaveAttribute('data-show-dpda', 'true');
    expect(dpdaToggle).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('heading', { name: /DPDA State Diagram/i }),
    ).toBeInTheDocument();

    await user.click(traceToggle);
    expect(studioGrid).toHaveAttribute('data-show-trace', 'true');
    expect(traceToggle).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('heading', { name: /Transition trace/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Expand diagram' }));
    expect(studioGrid).toHaveAttribute('data-diagram-expanded', 'true');
    expect(traceToggle).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen.queryByRole('heading', { name: /Transition trace/i }),
    ).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Restore diagram' }));
    expect(studioGrid).toHaveAttribute('data-diagram-expanded', 'false');
    expect(traceToggle).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('heading', { name: /Transition trace/i }),
    ).toBeInTheDocument();

    // Clicking Trace once while expanded with Trace previously open exits expanded mode and shows Trace.
    await user.click(screen.getByRole('button', { name: 'Expand diagram' }));
    expect(studioGrid).toHaveAttribute('data-diagram-expanded', 'true');
    expect(traceToggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(traceToggle);
    expect(studioGrid).toHaveAttribute('data-diagram-expanded', 'false');
    expect(traceToggle).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('heading', { name: /Transition trace/i }),
    ).toBeInTheDocument();

    await user.click(traceToggle);
    expect(studioGrid).toHaveAttribute('data-show-trace', 'false');
    expect(traceToggle).toHaveAttribute('aria-pressed', 'false');

    // Opening Trace from expanded DPDA exits expanded mode so Trace renders visibly.
    await user.click(screen.getByRole('button', { name: 'Expand diagram' }));
    expect(studioGrid).toHaveAttribute('data-diagram-expanded', 'true');
    await user.click(traceToggle);
    expect(studioGrid).toHaveAttribute('data-diagram-expanded', 'false');
    expect(studioGrid).toHaveAttribute('data-show-trace', 'true');
    expect(traceToggle).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('heading', { name: /Transition trace/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide Trace panel' }));
    expect(studioGrid).toHaveAttribute('data-show-trace', 'false');
    expect(traceToggle).toHaveAttribute('aria-pressed', 'false');

    // Hiding DPDA during active playback stops the playback timer immediately.
    await user.selectOptions(screen.getByLabelText(/Example sequence/i), 'G08');
    await user.click(screen.getByRole('button', { name: /Load example/i }));
    await user.click(screen.getByRole('button', { name: /^Validate$/i }));
    await user.click(screen.getByRole('button', { name: /^Play$/i }));
    expect(store.getState().isPlaying).toBe(true);

    await user.click(dpdaToggle);
    expect(studioGrid).toHaveAttribute('data-show-dpda', 'false');
    expect(store.getState().isPlaying).toBe(false);
    expect(
      screen.queryByRole('heading', { name: /DPDA State Diagram/i }),
    ).toBeNull();
  });

  it('expands the diagram cleanly on narrow viewports even when scrollIntoView is unavailable', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query === '(max-width: 1023px)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        cb(0);
        return 1;
      });

    const store = createSimulationStore();
    render(<App store={store} />);

    await user.click(screen.getByRole('button', { name: /^DPDA$/i }));
    await user.click(screen.getByRole('button', { name: 'Expand diagram' }));
    expect(rafSpy).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Restore diagram' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });
});

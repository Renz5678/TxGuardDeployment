import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { tokenize, validate } from '../../engine/index.ts';
import type { TransitionEvent } from '../../engine/types.ts';
import { CRITICAL_GOLDEN_TRACES } from '../../test/fixtures/golden.ts';
import { TransitionTrace } from './TransitionTrace.tsx';

describe('TransitionTrace', () => {
  it('renders an empty-state message when no transition events exist', () => {
    render(
      <TransitionTrace
        events={[]}
        selectedFrameIndex={0}
        onSeekFrame={vi.fn()}
      />,
    );

    expect(screen.getByText('Events: 0 (0 input, 0 ε)')).toBeInTheDocument();
    expect(screen.getByText('Frame 0 (initial)')).toBeInTheDocument();
    expect(
      screen.getByText(
        'No transition events recorded. Frame 0 shows initial (q₀, [Z₀]).',
      ),
    ).toBeInTheDocument();
  });

  it('renders G08 input and epsilon events, active row, and concrete search states', () => {
    const events = CRITICAL_GOLDEN_TRACES.G08;
    render(
      <TransitionTrace
        events={events}
        selectedFrameIndex={5}
        onSeekFrame={vi.fn()}
      />,
    );

    expect(screen.getByText('Events: 9 (6 input, 3 ε)')).toBeInTheDocument();
    expect(screen.getByText('Selected: Step 5 / 9')).toBeInTheDocument();

    const list = screen.getByRole('list', { name: 'Transition trace events' });
    const buttons = within(list).getAllByRole('button');
    expect(buttons).toHaveLength(9);

    expect(buttons[4]).toHaveAttribute('aria-current', 'step');
    expect(within(buttons[4]!).getByText('Selected')).toBeInTheDocument();
    expect(within(buttons[4]!).getByText('ε move')).toBeInTheDocument();
    expect(within(buttons[4]!).getByText('R9')).toBeInTheDocument();
    expect(within(buttons[4]!).getByText('Line 4')).toBeInTheDocument();
    expect(
      within(buttons[4]!).getByText('qRB(a) → qRB(a)'),
    ).toBeInTheDocument();
    expect(
      within(buttons[4]!).getByText(
        'Popped newer savepoint S(b) via ε move while searching for S(a).',
      ),
    ).toBeInTheDocument();

    expect(buttons[0]).not.toHaveAttribute('aria-current');
    expect(within(buttons[0]!).getByText('Input')).toBeInTheDocument();
    expect(within(buttons[0]!).getByText('BEGIN')).toBeInTheDocument();
    expect(within(buttons[7]!).getByText('qRL(a) → q₀')).toBeInTheDocument();
  });

  it('highlights no event row when viewing Frame 0', () => {
    render(
      <TransitionTrace
        events={CRITICAL_GOLDEN_TRACES.G08}
        selectedFrameIndex={0}
        onSeekFrame={vi.fn()}
      />,
    );

    expect(screen.getByText('Viewing Frame 0 (initial)')).toBeInTheDocument();
    const buttons = screen.getAllByRole('button');
    for (const button of buttons) {
      expect(button).not.toHaveAttribute('aria-current');
    }
  });

  it('invokes onSeekFrame on click and keyboard activation for input and epsilon rows', async () => {
    const user = userEvent.setup();
    const onSeekFrame = vi.fn();

    render(
      <TransitionTrace
        events={CRITICAL_GOLDEN_TRACES.G08}
        selectedFrameIndex={1}
        onSeekFrame={onSeekFrame}
      />,
    );

    const buttons = screen.getAllByRole('button');
    // Step 5 is an ε move (R9) on line 4.
    await user.click(buttons[4]!);
    expect(onSeekFrame).toHaveBeenCalledWith(5);

    // Activate Step 6 (ε move R8) via keyboard Enter and Step 8 (ε move R10) via Space.
    buttons[5]!.focus();
    await user.keyboard('{Enter}');
    expect(onSeekFrame).toHaveBeenCalledWith(6);

    buttons[7]!.focus();
    await user.keyboard(' ');
    expect(onSeekFrame).toHaveBeenCalledWith(8);
  });

  it('renders G12 partial rejection details and allows seeking to the rejecting ε step', async () => {
    const user = userEvent.setup();
    const onSeekFrame = vi.fn();

    render(
      <TransitionTrace
        events={CRITICAL_GOLDEN_TRACES.G12}
        selectedFrameIndex={7}
        onSeekFrame={onSeekFrame}
      />,
    );

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(7);

    const rejectRow = buttons[6]!;
    expect(rejectRow).toHaveAttribute('aria-current', 'step');
    expect(within(rejectRow).getByText('Reject')).toBeInTheDocument();
    expect(within(rejectRow).getByText('R12')).toBeInTheDocument();
    expect(within(rejectRow).getByText('qRB(a) → qreject')).toBeInTheDocument();
    const rejectExplanation = within(rejectRow).getByText(
      'Rejected via ε move at B: S(a) was not found in the current scope; prior pops remain removed.',
    );
    expect(rejectExplanation).toBeInTheDocument();
    expect(rejectExplanation.closest('.sr-only')).toBeNull();

    await user.click(buttons[5]!);
    expect(onSeekFrame).toHaveBeenCalledWith(6);
  });

  it('renders readable explanations for R2b, R4, R5, R11, R13, and R14 transitions', () => {
    const z0 = { kind: 'BOTTOM' } as const;
    const b = { kind: 'BOUNDARY' } as const;
    const sa = { kind: 'SAVEPOINT', id: 'a' } as const;
    const sb = { kind: 'SAVEPOINT', id: 'b' } as const;
    const q0 = { kind: 'NORMAL' } as const;
    const qrlA = { kind: 'RELEASE_SEARCH', id: 'a' } as const;
    const qreject = { kind: 'REJECT' } as const;

    const syntheticEvents: readonly TransitionEvent[] = [
      {
        step: 1,
        rule: 'R2b',
        input: { kind: 'SAVE', id: 'a', line: 1, index: 0, raw: 'SAVE(a)' },
        consumedInput: true,
        triggeringLine: 1,
        beforeState: q0,
        afterState: qreject,
        beforeStack: [z0],
        afterStack: [z0],
        explanationCode: 'NO_ACTIVE_TRANSACTION_FOR_SAVE',
      },
      {
        step: 2,
        rule: 'R4',
        input: { kind: 'COMMIT', line: 2, index: 1, raw: 'COMMIT' },
        consumedInput: true,
        triggeringLine: 2,
        beforeState: q0,
        afterState: qreject,
        beforeStack: [z0, b, sa],
        afterStack: [z0, b, sa],
        explanationCode: 'OPEN_SAVEPOINT_BLOCKS_COMMIT',
      },
      {
        step: 3,
        rule: 'R5',
        input: { kind: 'COMMIT', line: 3, index: 2, raw: 'COMMIT' },
        consumedInput: true,
        triggeringLine: 3,
        beforeState: q0,
        afterState: qreject,
        beforeStack: [z0],
        afterStack: [z0],
        explanationCode: 'NO_ACTIVE_TRANSACTION_FOR_COMMIT',
      },
      {
        step: 4,
        rule: 'R11',
        input: null,
        consumedInput: false,
        triggeringLine: 4,
        beforeState: qrlA,
        afterState: qrlA,
        beforeStack: [z0, b, sb],
        afterStack: [z0, b],
        explanationCode: 'RELEASE_POP_NEWER_SAVEPOINT',
      },
      {
        step: 5,
        rule: 'R13',
        input: null,
        consumedInput: false,
        triggeringLine: 5,
        beforeState: qrlA,
        afterState: qreject,
        beforeStack: [z0, b],
        afterStack: [z0, b],
        explanationCode: 'RELEASE_TARGET_NOT_IN_SCOPE',
      },
      {
        step: 6,
        rule: 'R14',
        input: { kind: 'BEGIN', line: 6, index: 5, raw: 'BEGIN' },
        consumedInput: true,
        triggeringLine: 6,
        beforeState: qreject,
        afterState: qreject,
        beforeStack: [z0, b],
        afterStack: [z0, b],
        explanationCode: 'REJECT_ABSORB_INPUT',
      },
    ];

    render(
      <TransitionTrace
        events={syntheticEvents}
        selectedFrameIndex={1}
        onSeekFrame={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        'Rejected: SAVE(a) requires an active transaction above Z₀.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Rejected: COMMIT cannot finish while S(a) remains open.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Rejected: COMMIT has no active transaction boundary.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Popped newer savepoint S(b) via ε move while searching to release S(a).',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Rejected via ε move at B: S(a) was not found in the current scope.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Absorbed BEGIN in qreject without changing the stack.'),
    ).toBeInTheDocument();
  });

  it('canonicalizes whitespace-padded raw operations in row labels and explanations', () => {
    const z0 = { kind: 'BOTTOM' } as const;
    const q0 = { kind: 'NORMAL' } as const;
    const qreject = { kind: 'REJECT' } as const;
    const paddedEvents: readonly TransitionEvent[] = [
      {
        step: 1,
        rule: 'R2b',
        input: {
          kind: 'SAVE',
          id: 'a',
          line: 1,
          index: 0,
          raw: '  \tSAVE(a)  ',
        },
        consumedInput: true,
        triggeringLine: 1,
        beforeState: q0,
        afterState: qreject,
        beforeStack: [z0],
        afterStack: [z0],
        explanationCode: 'NO_ACTIVE_TRANSACTION_FOR_SAVE',
      },
    ];

    render(
      <TransitionTrace
        events={paddedEvents}
        selectedFrameIndex={1}
        onSeekFrame={vi.fn()}
      />,
    );

    const row = screen.getByRole('button');
    expect(
      within(row).getByText('SAVE(a)', { normalizer: (text) => text }),
    ).toBeInTheDocument();
    expect(
      within(row).getByText(
        'Rejected: SAVE(a) requires an active transaction above Z₀.',
        { normalizer: (text) => text },
      ),
    ).toBeInTheDocument();
  });

  it('windows deep 1,000-op traces, supports page browsing, and steps selectedFrameIndex quickly', async () => {
    const user = userEvent.setup();
    const onSeekFrame = vi.fn();
    const deepSource = [
      'BEGIN',
      ...Array.from({ length: 998 }, () => 'SAVE(a)'),
      'ROLLBACK(b)',
    ].join('\n');
    const parsed = tokenize(deepSource);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const result = validate(parsed.operations);
    expect(result.events).toHaveLength(1999);

    const { container, rerender } = render(
      <TransitionTrace
        events={result.events}
        selectedFrameIndex={0}
        onSeekFrame={onSeekFrame}
      />,
    );

    expect(screen.getByText('Showing steps 1–100 of 1999')).toBeInTheDocument();
    expect(container.textContent?.length ?? 0).toBeLessThan(1_000_000);

    await user.click(screen.getByRole('button', { name: 'Next 100' }));
    expect(
      screen.getByText('Showing steps 101–200 of 1999'),
    ).toBeInTheDocument();
    await user.click(
      within(
        screen.getByRole('list', { name: 'Transition trace events' }),
      ).getAllByRole('button')[0]!,
    );
    expect(onSeekFrame).toHaveBeenCalledWith(101);

    await user.click(screen.getByRole('button', { name: 'Previous 100' }));
    expect(screen.getByText('Showing steps 1–100 of 1999')).toBeInTheDocument();

    for (let frame = 995; frame <= 1004; frame += 1) {
      rerender(
        <TransitionTrace
          events={result.events}
          selectedFrameIndex={frame}
          onSeekFrame={onSeekFrame}
        />,
      );
    }
    expect(
      within(
        screen.getByRole('list', { name: 'Transition trace events' }),
      ).getAllByRole('button'),
    ).toHaveLength(100);
    expect(
      screen.getByText('Showing steps 1001–1100 of 1999'),
    ).toBeInTheDocument();
    expect(container.textContent).toContain('(depth 999)');
    expect(screen.getByRole('button', { current: 'step' })).toHaveTextContent(
      '#1004',
    );

    // Manual page browse on Frame 0 must clear after moving away and returning via Reset/Previous.
    rerender(
      <TransitionTrace
        events={result.events}
        selectedFrameIndex={0}
        onSeekFrame={onSeekFrame}
      />,
    );
    expect(screen.getByText('Showing steps 1–100 of 1999')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next 100' }));
    expect(
      screen.getByText('Showing steps 101–200 of 1999'),
    ).toBeInTheDocument();

    rerender(
      <TransitionTrace
        events={result.events}
        selectedFrameIndex={1}
        onSeekFrame={onSeekFrame}
      />,
    );
    rerender(
      <TransitionTrace
        events={result.events}
        selectedFrameIndex={0}
        onSeekFrame={onSeekFrame}
      />,
    );
    expect(screen.getByText('Showing steps 1–100 of 1999')).toBeInTheDocument();
  }, 15_000);

  it('handles NaN selectedFrameIndex without triggering an infinite re-render loop or NaN header text', () => {
    const { container, rerender } = render(
      <TransitionTrace
        events={[]}
        selectedFrameIndex={Number.NaN}
        onSeekFrame={vi.fn()}
      />,
    );

    expect(screen.getByText('Frame 0 (initial)')).toBeInTheDocument();
    expect(container.textContent).not.toContain('NaN');

    rerender(
      <TransitionTrace
        events={CRITICAL_GOLDEN_TRACES.G08}
        selectedFrameIndex={Number.NaN}
        onSeekFrame={vi.fn()}
      />,
    );
    expect(screen.getByText('Viewing Frame 0 (initial)')).toBeInTheDocument();
    expect(container.textContent).not.toContain('NaN');
  });

  it('omits prior-pop wording on zero-pop R12/R13 rejections (G16, G17) while keeping it for G11', () => {
    const g16Parsed = tokenize('BEGIN\nRELEASE(a)');
    const g17Parsed = tokenize('ROLLBACK(a)');
    const g11Parsed = tokenize('BEGIN\nSAVE(a)\nROLLBACK(b)');
    expect(g16Parsed.ok && g17Parsed.ok && g11Parsed.ok).toBe(true);
    if (!g16Parsed.ok || !g17Parsed.ok || !g11Parsed.ok) return;

    const g16Events = validate(g16Parsed.operations).events;
    const g17Events = validate(g17Parsed.operations).events;
    const g11Events = validate(g11Parsed.operations).events;

    const { rerender } = render(
      <TransitionTrace
        events={g16Events}
        selectedFrameIndex={g16Events.length}
        onSeekFrame={vi.fn()}
      />,
    );
    expect(
      screen.getByText(
        'Rejected via ε move at B: S(a) was not found in the current scope.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/prior pops remain removed/i)).toBeNull();

    rerender(
      <TransitionTrace
        events={g17Events}
        selectedFrameIndex={g17Events.length}
        onSeekFrame={vi.fn()}
      />,
    );
    expect(
      screen.getByText(
        'Rejected via ε move at Z₀: S(a) was not found in the current scope.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/prior pops remain removed/i)).toBeNull();

    rerender(
      <TransitionTrace
        events={g11Events}
        selectedFrameIndex={g11Events.length}
        onSeekFrame={vi.fn()}
      />,
    );
    expect(
      screen.getByText(
        'Rejected via ε move at B: S(b) was not found in the current scope; prior pops remain removed.',
      ),
    ).toBeInTheDocument();
  });

  it('keeps header/pagination outside the scrolling list, resets scrollTop on page flips, and keeps active step visible', async () => {
    const user = userEvent.setup();
    const deepSource = [
      'BEGIN',
      ...Array.from({ length: 998 }, () => 'SAVE(a)'),
      'ROLLBACK(b)',
    ].join('\n');
    const parsed = tokenize(deepSource);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const result = validate(parsed.operations);
    const { container, rerender } = render(
      <TransitionTrace
        events={result.events}
        selectedFrameIndex={0}
        onSeekFrame={vi.fn()}
      />,
    );

    const section = container.querySelector('section');
    const heading = screen.getByRole('heading', { name: 'Transition trace' });
    const pagination = screen.getByRole('group', {
      name: 'Trace window navigation',
    });
    const list = screen.getByRole('list', { name: 'Transition trace events' });

    expect(section?.className).toContain('max-h-[28rem]');
    expect(list.className).toContain('overflow-y-auto');
    expect(list.contains(heading)).toBe(false);
    expect(list.contains(pagination)).toBe(false);

    list.scrollTop = 4000;
    await user.click(screen.getByRole('button', { name: 'Next 100' }));
    expect(list.scrollTop).toBe(0);

    rerender(
      <TransitionTrace
        events={result.events}
        selectedFrameIndex={100}
        onSeekFrame={vi.fn()}
      />,
    );
    list.scrollTop = 4000;
    rerender(
      <TransitionTrace
        events={result.events}
        selectedFrameIndex={101}
        onSeekFrame={vi.fn()}
      />,
    );
    expect(list.scrollTop).toBe(0);

    Object.defineProperty(list, 'clientHeight', {
      configurable: true,
      value: 300,
    });
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      bottom: 400,
      left: 0,
      right: 500,
      width: 500,
      height: 300,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });

    const row105 = screen.getByRole('button', { name: /^#105(?!\d)/ });
    vi.spyOn(row105, 'getBoundingClientRect').mockReturnValue({
      top: 520,
      bottom: 600,
      left: 0,
      right: 500,
      width: 500,
      height: 80,
      x: 0,
      y: 520,
      toJSON: () => ({}),
    });

    rerender(
      <TransitionTrace
        events={result.events}
        selectedFrameIndex={105}
        onSeekFrame={vi.fn()}
      />,
    );
    expect(list.scrollTop).toBe(200);

    const row102 = screen.getByRole('button', { name: /^#102(?!\d)/ });
    vi.spyOn(row102, 'getBoundingClientRect').mockReturnValue({
      top: 20,
      bottom: 100,
      left: 0,
      right: 500,
      width: 500,
      height: 80,
      x: 0,
      y: 20,
      toJSON: () => ({}),
    });

    rerender(
      <TransitionTrace
        events={result.events}
        selectedFrameIndex={102}
        onSeekFrame={vi.fn()}
      />,
    );
    expect(list.scrollTop).toBe(120);
  }, 15_000);
});

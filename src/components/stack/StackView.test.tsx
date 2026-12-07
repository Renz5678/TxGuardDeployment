import { render, screen, within } from '@testing-library/react';
import gsap from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tokenize, validate } from '../../engine/index.ts';
import type { StackSnapshot, TransitionEvent } from '../../engine/types.ts';
import { CRITICAL_GOLDEN_TRACES } from '../../test/fixtures/golden.ts';
import { hasPriorSearchPopsForEvent } from '../formatters.ts';
import { StackView } from './StackView.tsx';

function getTraceEvent(
  id: keyof typeof CRITICAL_GOLDEN_TRACES,
  step: number,
): TransitionEvent {
  const event = CRITICAL_GOLDEN_TRACES[id][step - 1];
  if (!event) {
    throw new Error(`Missing trace event ${id} step ${step}`);
  }
  return event;
}

afterEach(() => {
  vi.restoreAllMocks();
  gsap.globalTimeline.clear();
});

describe('StackView', () => {
  it('renders initial [Z₀] with bottom and top markers at frame 0', () => {
    render(
      <StackView frameIndex={0} stack={[{ kind: 'BOTTOM' }]} event={null} />,
    );

    const list = screen.getByRole('list', {
      name: 'Stack symbols from bottom to top',
    });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveAttribute('data-stack-top', 'true');
    expect(items[0]).toHaveTextContent('Z₀');
    expect(within(items[0]!).getByText('Bottom')).toBeInTheDocument();
    expect(within(items[0]!).getByText('Top')).toBeInTheDocument();
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Initial stack [Z₀]; no transition applied.',
    );
    expect(screen.getByText('Bottom → Top: [Z₀]')).toBeInTheDocument();
  });

  it('renders bottom-to-top push order with rightmost top marker', () => {
    const pushSavepointB = getTraceEvent('G08', 3);

    render(
      <StackView
        frameIndex={3}
        stack={pushSavepointB.afterStack}
        event={pushSavepointB}
      />,
    );

    const list = screen.getByRole('list', {
      name: 'Stack symbols from bottom to top',
    });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent('Z₀');
    expect(items[1]).toHaveTextContent('B');
    expect(items[2]).toHaveTextContent('S(a)');
    expect(items[3]).toHaveTextContent('S(b)');

    expect(items[0]).not.toHaveAttribute('data-stack-top');
    expect(items[3]).toHaveAttribute('data-stack-top', 'true');
    expect(within(items[3]!).getByText('Top')).toBeInTheDocument();
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Pushed S(b) onto the stack (R2a).',
    );
  });

  it('renders pop updates and removes the popped symbol from the stack list', () => {
    const popSavepointB = getTraceEvent('G08', 5);

    render(
      <StackView
        frameIndex={5}
        stack={popSavepointB.afterStack}
        event={popSavepointB}
      />,
    );

    const list = screen.getByRole('list', {
      name: 'Stack symbols from bottom to top',
    });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items.map((item) => item.textContent)).toEqual([
      'Z₀Bottom',
      'B',
      'S(a)Top',
    ]);
    expect(within(list).queryByText('S(b)')).not.toBeInTheDocument();
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Popped S(b) from the stack (R9).',
    );
    expect(screen.getByText('Removed: S(b)')).toBeInTheDocument();
  });

  it('renders retained target feedback on R8', () => {
    const retainTargetA = getTraceEvent('G08', 6);

    render(
      <StackView
        frameIndex={6}
        stack={retainTargetA.afterStack}
        event={retainTargetA}
      />,
    );

    const list = screen.getByRole('list', {
      name: 'Stack symbols from bottom to top',
    });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[2]).toHaveAttribute('data-stack-top', 'true');
    expect(items[2]).toHaveTextContent('S(a)');
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Retained target S(a) at the top (R8).',
    );
  });

  it('shows preserved stack after partial pops on G12 rejection (R12)', () => {
    const rejectAtBoundary = getTraceEvent('G12', 7);

    render(
      <StackView
        frameIndex={7}
        stack={rejectAtBoundary.afterStack}
        event={rejectAtBoundary}
        hadPriorSearchPops
      />,
    );

    const list = screen.getByRole('list', {
      name: 'Stack symbols from bottom to top',
    });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[3]).toHaveAttribute('data-stack-top', 'true');
    expect(items[3]).toHaveTextContent('B');
    expect(
      screen.getByText('Bottom → Top: [Z₀, B, S(a), B]'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Rejected at B (R12); partial pops remain removed.',
    );
  });

  it('distinguishes zero-pop R12/R13 rejections (G16, G17) from partial-pop rejections', () => {
    const g16Parsed = tokenize('BEGIN\nRELEASE(a)');
    expect(g16Parsed.ok).toBe(true);
    if (!g16Parsed.ok) return;
    const g16Result = validate(g16Parsed.operations);
    const g16Reject = g16Result.events[g16Result.events.length - 1];
    expect(g16Reject).toBeDefined();
    if (!g16Reject) return;

    const { rerender } = render(
      <StackView
        frameIndex={g16Result.events.length}
        stack={g16Reject.afterStack}
        event={g16Reject}
        hadPriorSearchPops={hasPriorSearchPopsForEvent(
          g16Result.events,
          g16Reject,
        )}
      />,
    );
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Rejected at B (R13); stack preserved.',
    );
    expect(screen.getByTestId('stack-feedback')).not.toHaveTextContent(
      /partial pops/i,
    );

    const g17Parsed = tokenize('ROLLBACK(a)');
    expect(g17Parsed.ok).toBe(true);
    if (!g17Parsed.ok) return;
    const g17Result = validate(g17Parsed.operations);
    const g17Reject = g17Result.events[g17Result.events.length - 1];
    expect(g17Reject).toBeDefined();
    if (!g17Reject) return;

    rerender(
      <StackView
        frameIndex={g17Result.events.length}
        stack={g17Reject.afterStack}
        event={g17Reject}
        hadPriorSearchPops={hasPriorSearchPopsForEvent(
          g17Result.events,
          g17Reject,
        )}
      />,
    );
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Rejected at Z₀ (R12); stack preserved.',
    );
    expect(screen.getByTestId('stack-feedback')).not.toHaveTextContent(
      /partial pops/i,
    );
  });

  it('cleans up gsap.context() tweens on rapid seek and unmount', () => {
    const createdContexts: gsap.Context[] = [];
    const originalContext = gsap.context.bind(gsap);
    const contextSpy = vi
      .spyOn(gsap, 'context')
      .mockImplementation((func, scope) => {
        const ctx = originalContext(func, scope);
        createdContexts.push(ctx);
        return ctx;
      });
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    const step1 = getTraceEvent('G08', 1);
    const step2 = getTraceEvent('G08', 2);
    const step5 = getTraceEvent('G08', 5);

    const { rerender, unmount } = render(
      <StackView frameIndex={1} stack={step1.afterStack} event={step1} />,
    );

    expect(contextSpy).toHaveBeenCalledTimes(1);
    expect(fromToSpy).toHaveBeenCalled();

    rerender(
      <StackView frameIndex={2} stack={step2.afterStack} event={step2} />,
    );
    expect(createdContexts[0]?.isReverted).toBe(true);
    expect(contextSpy).toHaveBeenCalledTimes(2);

    rerender(
      <StackView frameIndex={5} stack={step5.afterStack} event={step5} />,
    );
    expect(createdContexts[1]?.isReverted).toBe(true);
    expect(contextSpy).toHaveBeenCalledTimes(3);

    unmount();
    expect(createdContexts[2]?.isReverted).toBe(true);
    expect(gsap.globalTimeline.getChildren()).toHaveLength(0);
  });

  it('bypasses GSAP animations under prefers-reduced-motion while preserving text feedback', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    const contextSpy = vi.spyOn(gsap, 'context');
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    const pushStep = getTraceEvent('G08', 2);
    const popStep = getTraceEvent('G08', 5);
    const retainStep = getTraceEvent('G08', 6);
    const rejectStep = getTraceEvent('G12', 7);

    const { rerender } = render(
      <StackView frameIndex={2} stack={pushStep.afterStack} event={pushStep} />,
    );
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Pushed S(a) onto the stack (R2a).',
    );

    rerender(
      <StackView frameIndex={5} stack={popStep.afterStack} event={popStep} />,
    );
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Popped S(b) from the stack (R9).',
    );

    rerender(
      <StackView
        frameIndex={6}
        stack={retainStep.afterStack}
        event={retainStep}
      />,
    );
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Retained target S(a) at the top (R8).',
    );

    rerender(
      <StackView
        frameIndex={7}
        stack={rejectStep.afterStack}
        event={rejectStep}
        hadPriorSearchPops
      />,
    );
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Rejected at B (R12); partial pops remain removed.',
    );

    expect(contextSpy).not.toHaveBeenCalled();
    expect(fromToSpy).not.toHaveBeenCalled();
  });

  it('animates RETAIN and REJECT_PRESERVED feedback inside gsap.context() and cleans up on unmount', () => {
    const createdContexts: gsap.Context[] = [];
    const originalContext = gsap.context.bind(gsap);
    const contextSpy = vi
      .spyOn(gsap, 'context')
      .mockImplementation((func, scope) => {
        const ctx = originalContext(func, scope);
        createdContexts.push(ctx);
        return ctx;
      });
    const fromToSpy = vi.spyOn(gsap, 'fromTo');

    const retainStep = getTraceEvent('G08', 6);
    const rejectStep = getTraceEvent('G12', 7);

    const { rerender, unmount } = render(
      <StackView
        frameIndex={6}
        stack={retainStep.afterStack}
        event={retainStep}
      />,
    );

    expect(contextSpy).toHaveBeenCalledTimes(1);
    expect(fromToSpy).toHaveBeenCalledTimes(1);
    expect(fromToSpy).toHaveBeenLastCalledWith(
      expect.any(HTMLElement),
      { scale: 1.035 },
      expect.objectContaining({
        scale: 1,
        duration: 0.2,
        ease: 'power2.out',
      }),
    );

    rerender(
      <StackView
        frameIndex={7}
        stack={rejectStep.afterStack}
        event={rejectStep}
        hadPriorSearchPops
      />,
    );

    expect(createdContexts[0]?.isReverted).toBe(true);
    expect(contextSpy).toHaveBeenCalledTimes(2);
    expect(fromToSpy).toHaveBeenCalledTimes(2);
    expect(fromToSpy).toHaveBeenLastCalledWith(
      expect.any(HTMLElement),
      { x: 0 },
      expect.objectContaining({
        keyframes: [
          expect.objectContaining({
            x: -3,
            duration: 0.055,
            ease: 'power2.out',
          }),
          expect.objectContaining({
            x: 3,
            duration: 0.055,
            ease: 'power2.out',
          }),
          expect.objectContaining({
            x: -2,
            duration: 0.055,
            ease: 'power2.out',
          }),
          expect.objectContaining({
            x: 0,
            duration: 0.055,
            ease: 'power2.out',
          }),
        ],
      }),
    );

    unmount();
    expect(createdContexts[1]?.isReverted).toBe(true);
    expect(gsap.globalTimeline.getChildren()).toHaveLength(0);
  });

  it('guards an empty runtime stack without throwing TypeError', () => {
    const emptyStack = [] as unknown as StackSnapshot;
    render(<StackView frameIndex={0} stack={emptyStack} event={null} />);

    expect(screen.getByText('Top: Empty')).toBeInTheDocument();
    expect(screen.getByTestId('stack-feedback')).toHaveTextContent(
      'Stack is empty.',
    );
    expect(screen.getByText('Bottom → Top: []')).toBeInTheDocument();
  });

  it('bounds deep-stack DOM items while preserving bottom Z₀, top marker, and depth summary', () => {
    const deepStack = [
      { kind: 'BOTTOM' },
      { kind: 'BOUNDARY' },
      ...Array.from({ length: 997 }, () => ({
        kind: 'SAVEPOINT',
        id: 'a',
      })),
    ] as unknown as StackSnapshot;

    render(<StackView frameIndex={998} stack={deepStack} event={null} />);

    const list = screen.getByRole('list', {
      name: 'Stack symbols from bottom to top',
    });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(26);
    expect(items[0]).toHaveTextContent('Z₀');
    expect(items[1]).toHaveTextContent('… 974 more');
    expect(items[25]).toHaveAttribute('data-stack-top', 'true');
    expect(screen.getByText('Depth: 999')).toBeInTheDocument();
    expect(screen.getByText(/\(depth 999\)/)).toBeInTheDocument();
  });
});

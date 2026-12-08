import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import gsap from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RULE_IDS } from '../../engine/config.ts';
import type { TransitionEvent } from '../../engine/types.ts';
import {
  GOLDEN_FIXTURE_BY_ID,
  type GoldenFixtureId,
} from '../../test/fixtures/golden.ts';
import { StateDiagram } from './StateDiagram.tsx';

type RectBox = {
  readonly rule: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

function boxesOverlap(a: RectBox, b: RectBox): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function rectIntersectsCircle(
  rect: RectBox,
  cx: number,
  cy: number,
  r: number,
): boolean {
  const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.width));
  const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.height));
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < r * r;
}

type Point = {
  readonly x: number;
  readonly y: number;
};

function distanceToRect(point: Point, rect: RectBox): number {
  const dx = Math.max(rect.x - point.x, 0, point.x - (rect.x + rect.width));
  const dy = Math.max(rect.y - point.y, 0, point.y - (rect.y + rect.height));
  return Math.hypot(dx, dy);
}

/** Sample points along a line or quadratic/cubic Bezier edge for clearance checks. */
function sampleEdgePoints(edgeGroup: SVGGElement, steps = 200): Point[] {
  const line = edgeGroup.querySelector('line');
  if (line !== null) {
    const x1 = Number(line.getAttribute('x1'));
    const y1 = Number(line.getAttribute('y1'));
    const x2 = Number(line.getAttribute('x2'));
    const y2 = Number(line.getAttribute('y2'));
    return Array.from({ length: steps + 1 }, (_, index) => {
      const t = index / steps;
      return { x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t };
    });
  }

  const path = edgeGroup.querySelector('path');
  const d = path?.getAttribute('d')?.trim() ?? '';
  const quadMatch = d.match(
    /^M\s+([\d.]+)\s+([\d.]+)\s+Q\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)$/,
  );
  if (quadMatch !== null) {
    const [, x0, y0, cx, cy, x1, y1] = quadMatch.map(Number);
    return Array.from({ length: steps + 1 }, (_, index) => {
      const t = index / steps;
      const u = 1 - t;
      return {
        x: u * u * x0! + 2 * u * t * cx! + t * t * x1!,
        y: u * u * y0! + 2 * u * t * cy! + t * t * y1!,
      };
    });
  }

  const cubicMatch = d.match(
    /^M\s+([\d.]+)\s+([\d.]+)\s+C\s+([\d.]+)\s+([\d.]+),\s*([\d.]+)\s+([\d.]+),\s*([\d.]+)\s+([\d.]+)$/,
  );
  if (cubicMatch !== null) {
    const [, x0, y0, c1x, c1y, c2x, c2y, x1, y1] = cubicMatch.map(Number);
    return Array.from({ length: steps + 1 }, (_, index) => {
      const t = index / steps;
      const u = 1 - t;
      return {
        x:
          u * u * u * x0! +
          3 * u * u * t * c1x! +
          3 * u * t * t * c2x! +
          t * t * t * x1!,
        y:
          u * u * u * y0! +
          3 * u * u * t * c1y! +
          3 * u * t * t * c2y! +
          t * t * t * y1!,
      };
    });
  }

  throw new Error(
    `Unsupported edge geometry for ${edgeGroup.dataset.edge}: ${d}`,
  );
}

function getGoldenTraceStep(
  fixtureId: GoldenFixtureId,
  step: number,
): TransitionEvent {
  const event = GOLDEN_FIXTURE_BY_ID[fixtureId].expectedTrace?.[step - 1];
  if (event === undefined || event.step !== step) {
    throw new Error(`Expected ${fixtureId} trace step ${String(step)}`);
  }
  return event;
}

afterEach(() => {
  vi.restoreAllMocks();
  gsap.globalTimeline.clear();
});

describe('StateDiagram', () => {
  it('renders an inline SVG DPDA with initial double-circle q₀ and all 15 rules', () => {
    const { container } = render(
      <StateDiagram activeState={{ kind: 'NORMAL' }} activeRule={null} />,
    );

    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: q₀ (Normal processing · Accepting state)',
    );
    expect(screen.getByTestId('active-rule-summary')).toHaveTextContent(
      'Rule: None',
    );

    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('role', 'img');
    expect(svg).toHaveAttribute('viewBox', '0 0 956 520');

    const q0Node = container.querySelector('[data-state-node="NORMAL"]');
    expect(q0Node).toHaveAttribute('data-accepting', 'true');
    expect(q0Node).toHaveAttribute('data-active', 'true');
    expect(q0Node?.querySelectorAll('circle')).toHaveLength(2);

    const rejectNode = container.querySelector('[data-state-node="REJECT"]');
    expect(rejectNode).toHaveAttribute('data-accepting', 'false');
    expect(rejectNode).toHaveAttribute('data-active', 'false');

    const renderedRules = Array.from(
      container.querySelectorAll('g[data-rule]'),
    ).map((node) => node.getAttribute('data-rule'));
    expect(renderedRules).toHaveLength(15);
    expect(new Set(renderedRules)).toEqual(new Set(RULE_IDS));
  });

  it('shows idle state when activeState and activeRule are null', () => {
    const { container } = render(
      <StateDiagram activeState={null} activeRule={null} />,
    );

    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: Idle (No active run)',
    );
    expect(screen.getByTestId('active-rule-summary')).toHaveTextContent(
      'Rule: None',
    );
    expect(
      container.querySelectorAll('[data-state-node][data-active="true"]'),
    ).toHaveLength(0);
    expect(
      container.querySelectorAll('[data-rule][data-active="true"]'),
    ).toHaveLength(0);
  });

  it('distinguishes concrete qRB(a) vs qRB(b) and qRL(a) vs qRL(b) labels', () => {
    const { container, rerender } = render(
      <StateDiagram
        activeState={{ kind: 'ROLLBACK_SEARCH', id: 'a' }}
        activeRule="R6"
      />,
    );

    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: qRB(a)',
    );
    expect(
      container.querySelector('[data-state-node="ROLLBACK_SEARCH"]'),
    ).toHaveTextContent('qRB(a)');
    expect(container.querySelector('[data-rule="R6"]')).toHaveTextContent(
      'R6: ROLLBACK(a), X → None',
    );
    expect(container.querySelector('[data-rule="R8"]')).toHaveTextContent(
      'R8: ε, S(a) → Retain',
    );
    expect(container.querySelector('[data-rule="R9"]')).toHaveTextContent(
      'R9: ε, S(y) [y≠a] → Pop',
    );

    rerender(
      <StateDiagram
        activeState={{ kind: 'ROLLBACK_SEARCH', id: 'b' }}
        activeRule="R9"
      />,
    );
    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: qRB(b)',
    );
    expect(
      container.querySelector('[data-state-node="ROLLBACK_SEARCH"]'),
    ).toHaveTextContent('qRB(b)');
    expect(container.querySelector('[data-rule="R6"]')).toHaveTextContent(
      'R6: ROLLBACK(b), X → None',
    );
    expect(container.querySelector('[data-rule="R8"]')).toHaveTextContent(
      'R8: ε, S(b) → Retain',
    );
    expect(container.querySelector('[data-rule="R9"]')).toHaveTextContent(
      'R9: ε, S(y) [y≠b] → Pop',
    );

    rerender(
      <StateDiagram
        activeState={{ kind: 'RELEASE_SEARCH', id: 'a' }}
        activeRule="R7"
      />,
    );
    expect(
      container.querySelector('[data-state-node="RELEASE_SEARCH"]'),
    ).toHaveTextContent('qRL(a)');
    expect(container.querySelector('[data-rule="R7"]')).toHaveTextContent(
      'R7: RELEASE(a), X → None',
    );
    expect(container.querySelector('[data-rule="R10"]')).toHaveTextContent(
      'R10: ε, S(a) → Pop S(a)',
    );

    rerender(
      <StateDiagram
        activeState={{ kind: 'RELEASE_SEARCH', id: 'b' }}
        activeRule="R11"
      />,
    );
    expect(
      container.querySelector('[data-state-node="RELEASE_SEARCH"]'),
    ).toHaveTextContent('qRL(b)');
    expect(container.querySelector('[data-rule="R7"]')).toHaveTextContent(
      'R7: RELEASE(b), X → None',
    );
    expect(container.querySelector('[data-rule="R11"]')).toHaveTextContent(
      'R11: ε, S(y) [y≠b] → Pop',
    );
  });

  it('highlights G08 search transitions and G12 / R14 rejection trap paths', () => {
    const g08Step4 = getGoldenTraceStep('G08', 4);
    const g12Reject = getGoldenTraceStep('G12', 7);
    expect(g08Step4.rule).toBe('R6');
    expect(g12Reject.rule).toBe('R12');

    const { container, rerender } = render(
      <StateDiagram
        activeState={g08Step4.afterState}
        activeRule={g08Step4.rule}
        transitionFromState={g08Step4.beforeState}
      />,
    );

    expect(
      container.querySelector('[data-state-node="ROLLBACK_SEARCH"]'),
    ).toHaveAttribute('data-active', 'true');
    expect(container.querySelector('[data-edge="q0-to-qRB"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    expect(container.querySelector('[data-rule="R6"]')).toHaveAttribute(
      'data-active',
      'true',
    );

    rerender(
      <StateDiagram
        activeState={g12Reject.afterState}
        activeRule={g12Reject.rule}
        transitionFromState={g12Reject.beforeState}
      />,
    );
    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: qreject',
    );
    expect(screen.getByTestId('active-rule-summary')).toHaveTextContent(
      'Rule: R12',
    );
    expect(
      container.querySelector('[data-state-node="REJECT"]'),
    ).toHaveAttribute('data-active', 'true');
    const rollbackNode = container.querySelector(
      '[data-state-node="ROLLBACK_SEARCH"]',
    );
    expect(rollbackNode).toHaveAttribute('data-active', 'false');
    expect(rollbackNode).toHaveTextContent('qRB(a)');
    expect(
      container.querySelector('[data-edge="qRB-to-qreject"]'),
    ).toHaveAttribute('data-active', 'true');
    const r12Badge = container.querySelector('[data-rule="R12"]');
    expect(r12Badge).toHaveAttribute('data-active', 'true');
    expect(r12Badge).toHaveAttribute('data-rejection', 'true');

    rerender(
      <StateDiagram activeState={{ kind: 'REJECT' }} activeRule="R14" />,
    );
    expect(
      container.querySelector('[data-edge="qreject-self"]'),
    ).toHaveAttribute('data-active', 'true');
    const r14Badge = container.querySelector('[data-rule="R14"]');
    expect(r14Badge).toHaveAttribute('data-active', 'true');
    expect(r14Badge).toHaveAttribute('data-rejection', 'true');
    expect(r14Badge).toHaveTextContent('R14: a ∈ Σ, X → Trap');
  });

  it('keeps concrete savepoint labels when exiting search states via R8, R10, and R12', () => {
    const g08Step6 = getGoldenTraceStep('G08', 6);
    const g08Step8 = getGoldenTraceStep('G08', 8);
    const g12Step7 = getGoldenTraceStep('G12', 7);
    expect(g08Step6.rule).toBe('R8');
    expect(g08Step8.rule).toBe('R10');
    expect(g12Step7.rule).toBe('R12');

    const { container, rerender } = render(
      <StateDiagram
        activeState={g08Step6.afterState}
        activeRule={g08Step6.rule}
        transitionFromState={g08Step6.beforeState}
      />,
    );

    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: q₀',
    );
    expect(screen.getByTestId('active-rule-summary')).toHaveTextContent(
      'Rule: R8',
    );
    expect(
      container.querySelector('[data-state-node="NORMAL"]'),
    ).toHaveAttribute('data-active', 'true');
    const g08R8RollbackNode = container.querySelector(
      '[data-state-node="ROLLBACK_SEARCH"]',
    );
    expect(g08R8RollbackNode).toHaveAttribute('data-active', 'false');
    expect(g08R8RollbackNode).toHaveTextContent('qRB(a)');
    expect(
      container.querySelector('[data-state-node="RELEASE_SEARCH"]'),
    ).toHaveTextContent('qRL(x)');
    expect(container.querySelector('[data-edge="qRB-to-q0"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    const r8Badge = container.querySelector('[data-rule="R8"]');
    expect(r8Badge).toHaveAttribute('data-active', 'true');
    expect(r8Badge).toHaveTextContent('R8: ε, S(a) → Retain');

    rerender(
      <StateDiagram
        activeState={g08Step8.afterState}
        activeRule={g08Step8.rule}
        transitionFromState={g08Step8.beforeState}
      />,
    );

    expect(
      container.querySelector('[data-state-node="NORMAL"]'),
    ).toHaveAttribute('data-active', 'true');
    const g08R10ReleaseNode = container.querySelector(
      '[data-state-node="RELEASE_SEARCH"]',
    );
    expect(g08R10ReleaseNode).toHaveAttribute('data-active', 'false');
    expect(g08R10ReleaseNode).toHaveTextContent('qRL(a)');
    expect(
      container.querySelector('[data-state-node="ROLLBACK_SEARCH"]'),
    ).toHaveTextContent('qRB(x)');
    expect(container.querySelector('[data-edge="qRL-to-q0"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    const r10Badge = container.querySelector('[data-rule="R10"]');
    expect(r10Badge).toHaveAttribute('data-active', 'true');
    expect(r10Badge).toHaveTextContent('R10: ε, S(a) → Pop S(a)');

    rerender(
      <StateDiagram
        activeState={g12Step7.afterState}
        activeRule={g12Step7.rule}
        transitionFromState={g12Step7.beforeState}
      />,
    );

    expect(
      container.querySelector('[data-state-node="REJECT"]'),
    ).toHaveAttribute('data-active', 'true');
    const g12RollbackNode = container.querySelector(
      '[data-state-node="ROLLBACK_SEARCH"]',
    );
    expect(g12RollbackNode).toHaveAttribute('data-active', 'false');
    expect(g12RollbackNode).toHaveTextContent('qRB(a)');
    expect(
      container.querySelector('[data-edge="qRB-to-qreject"]'),
    ).toHaveAttribute('data-active', 'true');
    expect(container.querySelector('[data-rule="R12"]')).toHaveAttribute(
      'data-active',
      'true',
    );
  });

  it('places all 15 rule badges inside the viewBox without badge or node overlaps', () => {
    const { container } = render(
      <StateDiagram activeState={{ kind: 'NORMAL' }} activeRule="R1" />,
    );

    const boxes: RectBox[] = Array.from(
      container.querySelectorAll<SVGGElement>('g[data-rule]'),
    ).map((group) => {
      const rect = group.querySelector('rect');
      expect(rect).not.toBeNull();
      return {
        rule: group.getAttribute('data-rule') ?? '',
        x: Number(rect!.getAttribute('x')),
        y: Number(rect!.getAttribute('y')),
        width: Number(rect!.getAttribute('width')),
        height: Number(rect!.getAttribute('height')),
      };
    });

    const nodeCircles = Array.from(
      container.querySelectorAll<SVGCircleElement>(
        'g[data-state-node] > circle:first-child',
      ),
    ).map((circle) => ({
      cx: Number(circle.getAttribute('cx')),
      cy: Number(circle.getAttribute('cy')),
      r: Number(circle.getAttribute('r')),
    }));

    expect(boxes).toHaveLength(15);
    expect(nodeCircles).toHaveLength(4);

    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(956);
      expect(box.y + box.height).toBeLessThanOrEqual(520);

      for (const circle of nodeCircles) {
        expect(rectIntersectsCircle(box, circle.cx, circle.cy, circle.r)).toBe(
          false,
        );
      }
    }

    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        expect(
          boxesOverlap(boxes[i]!, boxes[j]!),
          `Rule badges ${boxes[i]!.rule} and ${boxes[j]!.rule} overlap`,
        ).toBe(false);
      }
    }

    const edgeGroups = Array.from(
      container.querySelectorAll<SVGGElement>('g[data-edge]'),
    );
    expect(edgeGroups).toHaveLength(12);

    for (const edgeGroup of edgeGroups) {
      const edgeName = edgeGroup.getAttribute('data-edge') ?? '';
      const points = sampleEdgePoints(edgeGroup);
      for (const box of boxes) {
        const minClearance = Math.min(
          ...points.map((point) => distanceToRect(point, box)),
        );
        expect(
          minClearance,
          `Edge ${edgeName} clears rule badge ${box.rule} by only ${minClearance.toFixed(2)}px`,
        ).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('supports keyboard focus on the diagram region and exposes accessible SVG labels', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <StateDiagram
        activeState={{ kind: 'ROLLBACK_SEARCH', id: 'c' }}
        activeRule="R6"
      />,
    );

    const region = screen.getByRole('region', {
      name: 'DPDA state transition diagram',
    });
    await user.tab();
    expect(screen.getByRole('button', { name: 'Zoom in' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Fit' })).toHaveFocus();
    await user.tab();
    expect(region).toHaveFocus();

    const svg = container.querySelector('svg');
    expect(svg?.querySelector('title')).toHaveTextContent(
      'TxGuard Deterministic Pushdown Automaton State Diagram',
    );
    expect(svg?.querySelector('desc')).toHaveTextContent(
      'Current state: qRB(c). Active rule: R6.',
    );
  });

  it('mutes its active summary live region during playback', () => {
    const { rerender } = render(
      <StateDiagram activeState={{ kind: 'NORMAL' }} activeRule="R1" />,
    );

    const summaryContainer = screen
      .getByTestId('active-state-summary')
      .closest('[aria-live]');
    expect(summaryContainer).toHaveAttribute('aria-live', 'polite');

    rerender(
      <StateDiagram
        activeState={{ kind: 'NORMAL' }}
        activeRule="R1"
        isPlaying
      />,
    );
    expect(summaryContainer).toHaveAttribute('aria-live', 'off');
  });

  it('runs gsap.context() on active rule transitions and reverts cleanly on rapid rerender and unmount', () => {
    const createdContexts: gsap.Context[] = [];
    const originalContext = gsap.context.bind(gsap);
    const contextSpy = vi
      .spyOn(gsap, 'context')
      .mockImplementation((func, scope) => {
        const ctx = originalContext(func, scope);
        createdContexts.push(ctx);
        return ctx;
      });
    const timelineSpy = vi.spyOn(gsap, 'timeline');

    const { container, rerender, unmount } = render(
      <StateDiagram
        activeState={{ kind: 'NORMAL' }}
        activeRule="R1"
        frameIndex={1}
      />,
    );

    expect(
      container.querySelector('[data-diagram-motion-back="true"]'),
    ).not.toBeNull();
    expect(container.querySelector('[data-motion-halo="true"]')).not.toBeNull();
    expect(
      container.querySelector('[data-diagram-motion-front="true"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-motion-edge-sweep="true"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-motion-token="true"]'),
    ).not.toBeNull();
    expect(contextSpy).toHaveBeenCalledTimes(1);
    expect(timelineSpy).toHaveBeenCalledTimes(1);

    rerender(
      <StateDiagram
        activeState={{ kind: 'ROLLBACK_SEARCH', id: 'a' }}
        activeRule="R6"
        transitionFromState={{ kind: 'NORMAL' }}
        frameIndex={2}
      />,
    );
    expect(createdContexts[0]?.isReverted).toBe(true);
    expect(contextSpy).toHaveBeenCalledTimes(2);

    rerender(
      <StateDiagram
        activeState={{ kind: 'REJECT' }}
        activeRule="R12"
        transitionFromState={{ kind: 'ROLLBACK_SEARCH', id: 'a' }}
        frameIndex={3}
      />,
    );
    expect(createdContexts[1]?.isReverted).toBe(true);
    expect(contextSpy).toHaveBeenCalledTimes(3);

    unmount();
    expect(createdContexts[2]?.isReverted).toBe(true);
    expect(gsap.globalTimeline.getChildren()).toHaveLength(0);
  });

  it('re-triggers transition animation for repeated same-rule transitions when frameIndex changes', () => {
    const createdContexts: gsap.Context[] = [];
    const originalContext = gsap.context.bind(gsap);
    const contextSpy = vi
      .spyOn(gsap, 'context')
      .mockImplementation((func, scope) => {
        const ctx = originalContext(func, scope);
        createdContexts.push(ctx);
        return ctx;
      });
    const timelineSpy = vi.spyOn(gsap, 'timeline');

    const { rerender, unmount } = render(
      <StateDiagram
        activeState={{ kind: 'NORMAL' }}
        activeRule="R1"
        frameIndex={1}
      />,
    );
    expect(contextSpy).toHaveBeenCalledTimes(1);
    expect(timelineSpy).toHaveBeenCalledTimes(1);

    rerender(
      <StateDiagram
        activeState={{ kind: 'NORMAL' }}
        activeRule="R1"
        frameIndex={2}
      />,
    );
    expect(createdContexts[0]?.isReverted).toBe(true);
    expect(contextSpy).toHaveBeenCalledTimes(2);
    expect(timelineSpy).toHaveBeenCalledTimes(2);

    unmount();
    expect(createdContexts[1]?.isReverted).toBe(true);
    expect(gsap.globalTimeline.getChildren()).toHaveLength(0);
  });

  it('bypasses GSAP under prefers-reduced-motion while updating active state, edge, rule, and summaries', () => {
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
    const timelineSpy = vi.spyOn(gsap, 'timeline');
    const fromToSpy = vi.spyOn(gsap, 'fromTo');
    const toSpy = vi.spyOn(gsap, 'to');

    const { container, rerender } = render(
      <StateDiagram
        activeState={{ kind: 'NORMAL' }}
        activeRule="R1"
        frameIndex={1}
      />,
    );

    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: q₀',
    );
    expect(screen.getByTestId('active-rule-summary')).toHaveTextContent(
      'Rule: R1',
    );
    expect(container.querySelector('[data-edge="q0-self"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    expect(container.querySelector('[data-rule="R1"]')).toHaveAttribute(
      'data-active',
      'true',
    );

    rerender(
      <StateDiagram
        activeState={{ kind: 'ROLLBACK_SEARCH', id: 'b' }}
        activeRule="R6"
        transitionFromState={{ kind: 'NORMAL' }}
        frameIndex={2}
      />,
    );

    expect(screen.getByTestId('active-state-summary')).toHaveTextContent(
      'State: qRB(b)',
    );
    expect(screen.getByTestId('active-rule-summary')).toHaveTextContent(
      'Rule: R6',
    );
    expect(
      container.querySelector('[data-state-node="ROLLBACK_SEARCH"]'),
    ).toHaveAttribute('data-active', 'true');
    expect(container.querySelector('[data-edge="q0-to-qRB"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    expect(container.querySelector('[data-rule="R6"]')).toHaveAttribute(
      'data-active',
      'true',
    );
    expect(contextSpy).not.toHaveBeenCalled();
    expect(timelineSpy).not.toHaveBeenCalled();
    expect(fromToSpy).not.toHaveBeenCalled();
    expect(toSpy).not.toHaveBeenCalled();
  });

  it('moves the traveling token along CUBIC, QUADRATIC, and LINE edges and hides it on completion', () => {
    const timelines: gsap.core.Timeline[] = [];
    const originalTimeline = gsap.timeline.bind(gsap);
    vi.spyOn(gsap, 'timeline').mockImplementation((vars) => {
      const tl = originalTimeline(vars);
      timelines.push(tl);
      return tl;
    });

    // CUBIC edge (q0-self, R1): check fade-in, midpoint, fade-out, and completion cleanup.
    const { container, rerender, unmount } = render(
      <StateDiagram
        activeState={{ kind: 'NORMAL' }}
        activeRule="R1"
        frameIndex={1}
      />,
    );

    const tokenGroup = container.querySelector(
      '[data-motion-token-group="true"]',
    );
    const token = container.querySelector('[data-motion-token="true"]');
    const glow = container.querySelector('[data-motion-token-glow="true"]');
    const sweep = container.querySelector('[data-motion-edge-sweep="true"]');
    expect(tokenGroup).not.toBeNull();
    expect(token).not.toBeNull();
    expect(glow).not.toBeNull();
    expect(sweep).not.toBeNull();

    function expectTokenAtMidpoint(edgeName: string) {
      const edge = container.querySelector<SVGGElement>(
        `[data-edge="${edgeName}"]`,
      );
      if (edge === null) {
        throw new Error(`Expected rendered edge ${edgeName}`);
      }
      const midpoint = sampleEdgePoints(edge, 2)[1]!;
      expect(Number(tokenGroup!.getAttribute('data-x'))).toBeCloseTo(
        midpoint.x,
        2,
      );
      expect(Number(tokenGroup!.getAttribute('data-y'))).toBeCloseTo(
        midpoint.y,
        2,
      );
    }

    const cubicTween = timelines.at(-1)?.getChildren()[0];
    expect(cubicTween).toBeDefined();
    cubicTween!.progress(0.06);
    const fadeInOpacity = Number(token!.getAttribute('opacity'));
    expect(fadeInOpacity).toBeGreaterThan(0);
    expect(fadeInOpacity).toBeLessThan(1);

    cubicTween!.progress(0.5);
    expectTokenAtMidpoint('q0-self');
    expect(Number(token!.getAttribute('opacity'))).toBe(1);
    expect(Number(glow!.getAttribute('opacity'))).toBeCloseTo(0.34, 2);

    cubicTween!.progress(0.91);
    const fadeOutOpacity = Number(token!.getAttribute('opacity'));
    expect(fadeOutOpacity).toBeGreaterThan(0);
    expect(fadeOutOpacity).toBeLessThan(1);

    cubicTween!.progress(1);
    expect(token!.getAttribute('opacity')).toBe('0');
    expect(glow!.getAttribute('opacity')).toBe('0');

    // QUADRATIC edge (q0-to-qRB, R6): midpoint and completion cleanup.
    rerender(
      <StateDiagram
        activeState={{ kind: 'ROLLBACK_SEARCH', id: 'a' }}
        activeRule="R6"
        transitionFromState={{ kind: 'NORMAL' }}
        frameIndex={2}
      />,
    );
    const quadraticTween = timelines.at(-1)?.getChildren()[0];
    expect(quadraticTween).toBeDefined();
    quadraticTween!.progress(0.5);
    expectTokenAtMidpoint('q0-to-qRB');
    expect(Number(token!.getAttribute('opacity'))).toBe(1);
    quadraticTween!.progress(1);
    expect(token!.getAttribute('opacity')).toBe('0');
    expect(glow!.getAttribute('opacity')).toBe('0');

    // LINE edge (qRB-to-qreject, R12): midpoint and completion cleanup.
    rerender(
      <StateDiagram
        activeState={{ kind: 'REJECT' }}
        activeRule="R12"
        transitionFromState={{ kind: 'ROLLBACK_SEARCH', id: 'a' }}
        frameIndex={3}
      />,
    );
    const lineTween = timelines.at(-1)?.getChildren()[0];
    expect(lineTween).toBeDefined();
    lineTween!.progress(0.5);
    expectTokenAtMidpoint('qRB-to-qreject');
    expect(Number(token!.getAttribute('opacity'))).toBe(1);
    lineTween!.progress(1);
    expect(token!.getAttribute('opacity')).toBe('0');
    expect(glow!.getAttribute('opacity')).toBe('0');

    unmount();
    expect(gsap.globalTimeline.getChildren()).toHaveLength(0);
  });

  it('controls zoom bounds, fit reset, and expand toggle', async () => {
    const user = userEvent.setup();
    const onToggleExpanded = vi.fn();
    const { container, rerender } = render(
      <StateDiagram
        expanded={false}
        onToggleExpanded={onToggleExpanded}
        activeState={{ kind: 'NORMAL' }}
        activeRule="R1"
      />,
    );

    const svg = container.querySelector('svg');
    const zoomOut = screen.getByRole('button', { name: 'Zoom out' });
    const zoomIn = screen.getByRole('button', { name: 'Zoom in' });
    const fit = screen.getByRole('button', { name: 'Fit' });
    const expand = screen.getByRole('button', { name: 'Expand diagram' });

    expect(zoomOut).toBeDisabled();
    expect(zoomIn).toBeEnabled();
    expect(expand).toHaveAttribute('aria-expanded', 'false');

    for (let step = 0; step < 6; step += 1) {
      await user.click(zoomIn);
    }
    expect(zoomIn).toBeDisabled();
    expect(zoomOut).toBeEnabled();
    expect(svg?.style.width).toBe('calc(var(--diagram-base-width) * 2.5)');

    await user.click(zoomOut);
    expect(zoomIn).toBeEnabled();
    expect(svg?.style.width).toBe('calc(var(--diagram-base-width) * 2.25)');

    await user.click(fit);
    expect(zoomOut).toBeDisabled();
    expect(svg?.style.width).toBe('var(--diagram-fit-width)');

    await user.click(expand);
    expect(onToggleExpanded).toHaveBeenCalledTimes(1);

    rerender(
      <StateDiagram
        expanded
        onToggleExpanded={onToggleExpanded}
        activeState={{ kind: 'NORMAL' }}
        activeRule="R1"
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Restore diagram' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });
});

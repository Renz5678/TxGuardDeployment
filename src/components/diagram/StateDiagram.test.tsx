import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { RULE_IDS } from '../../engine/config.ts';
import { GOLDEN_FIXTURE_BY_ID } from '../../test/fixtures/golden.ts';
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
    const g08Step4 = GOLDEN_FIXTURE_BY_ID.G08.expectedTrace?.[3];
    const g12Reject = GOLDEN_FIXTURE_BY_ID.G12.expectedTrace?.[6];
    expect(g08Step4?.rule).toBe('R6');
    expect(g12Reject?.rule).toBe('R12');

    const { container, rerender } = render(
      <StateDiagram
        activeState={g08Step4!.afterState}
        activeRule={g08Step4!.rule}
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
        activeState={g12Reject!.afterState}
        activeRule={g12Reject!.rule}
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
    expect(region).toHaveFocus();

    const svg = container.querySelector('svg');
    expect(svg?.querySelector('title')).toHaveTextContent(
      'TxGuard Deterministic Pushdown Automaton State Diagram',
    );
    expect(svg?.querySelector('desc')).toHaveTextContent(
      'Current state: qRB(c). Active rule: R6.',
    );
  });
});

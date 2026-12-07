/*
 * Inline SVG textbook DPDA diagram for TxGuard (q0, qRB(x), qRL(x), qreject).
 * Invariant: RuleBadge boxes are placed clear of all state circles, edge paths, and sibling badges;
 * decorative motion layers sit outside data-state-node/data-edge/data-rule groups and animate inside gsap.context().
 */
import gsap from 'gsap';
import { useEffect, useId, useRef } from 'react';
import type {
  AutomatonState,
  RuleId,
  SearchState,
} from '../../engine/types.ts';
import type { StateDiagramProps } from '../../stores/types.ts';
import { prefersReducedMotion } from '../formatters.ts';

type StateNodeKind = AutomatonState['kind'];

type StateNodeGeometry = {
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
  readonly haloR: number;
  readonly haloColor: string;
};

const STATE_NODE_GEOMETRY: Readonly<Record<StateNodeKind, StateNodeGeometry>> =
  {
    NORMAL: { cx: 165, cy: 260, r: 44, haloR: 50, haloColor: '#daed6d' },
    ROLLBACK_SEARCH: {
      cx: 470,
      cy: 130,
      r: 42,
      haloR: 48,
      haloColor: '#f59e0b',
    },
    RELEASE_SEARCH: {
      cx: 470,
      cy: 390,
      r: 42,
      haloR: 48,
      haloColor: '#f59e0b',
    },
    REJECT: { cx: 716, cy: 260, r: 42, haloR: 48, haloColor: '#f43f5e' },
  };

type LineEdgeGeometry = {
  readonly kind: 'LINE';
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
};

type CurveEdgeGeometry =
  | {
      readonly kind: 'QUADRATIC';
      readonly x0: number;
      readonly y0: number;
      readonly cx: number;
      readonly cy: number;
      readonly x1: number;
      readonly y1: number;
    }
  | {
      readonly kind: 'CUBIC';
      readonly x0: number;
      readonly y0: number;
      readonly c1x: number;
      readonly c1y: number;
      readonly c2x: number;
      readonly c2y: number;
      readonly x1: number;
      readonly y1: number;
    };

type EdgeGeometry = LineEdgeGeometry | CurveEdgeGeometry;

// Single source of truth shared between rendered SVG edges and GSAP token paths.
const EDGES = {
  q0Self: {
    kind: 'CUBIC',
    x0: 136,
    y0: 225,
    c1x: 102,
    c1y: 142,
    c2x: 198,
    c2y: 142,
    x1: 178,
    y1: 214,
  },
  q0ToQreject: {
    kind: 'LINE',
    x0: 211,
    y0: 260,
    x1: 668,
    y1: 260,
  },
  q0ToQrb: {
    kind: 'QUADRATIC',
    x0: 186,
    y0: 220,
    cx: 238,
    cy: 88,
    x1: 429,
    y1: 116,
  },
  q0ToQrl: {
    kind: 'QUADRATIC',
    x0: 186,
    y0: 300,
    cx: 238,
    cy: 432,
    x1: 429,
    y1: 404,
  },
  qrbToQ0: {
    kind: 'QUADRATIC',
    x0: 440,
    y0: 160,
    cx: 355,
    cy: 232,
    x1: 208,
    y1: 246,
  },
  qrbSelf: {
    kind: 'CUBIC',
    x0: 446,
    y0: 94,
    c1x: 425,
    c1y: 34,
    c2x: 515,
    c2y: 34,
    x1: 494,
    y1: 94,
  },
  qrlToQ0: {
    kind: 'QUADRATIC',
    x0: 440,
    y0: 360,
    cx: 355,
    cy: 288,
    x1: 208,
    y1: 274,
  },
  qrlSelf: {
    kind: 'CUBIC',
    x0: 446,
    y0: 426,
    c1x: 425,
    c1y: 486,
    c2x: 515,
    c2y: 486,
    x1: 494,
    y1: 426,
  },
  qrbToQreject: { kind: 'LINE', x0: 509, y0: 148, x1: 676, y1: 239 },
  qrlToQreject: { kind: 'LINE', x0: 509, y0: 372, x1: 676, y1: 281 },
  qrejectSelf: {
    kind: 'CUBIC',
    x0: 754,
    y0: 238,
    c1x: 806,
    c1y: 208,
    c2x: 806,
    c2y: 312,
    x1: 754,
    y1: 282,
  },
} as const satisfies Record<string, EdgeGeometry>;

const RULE_EDGE_GEOMETRY: Readonly<Record<RuleId, EdgeGeometry>> = {
  R1: EDGES.q0Self,
  R2a: EDGES.q0Self,
  R2b: EDGES.q0ToQreject,
  R3: EDGES.q0Self,
  R4: EDGES.q0ToQreject,
  R5: EDGES.q0ToQreject,
  R6: EDGES.q0ToQrb,
  R7: EDGES.q0ToQrl,
  R8: EDGES.qrbToQ0,
  R9: EDGES.qrbSelf,
  R10: EDGES.qrlToQ0,
  R11: EDGES.qrlSelf,
  R12: EDGES.qrbToQreject,
  R13: EDGES.qrlToQreject,
  R14: EDGES.qrejectSelf,
};

function formatCurvePath(geometry: CurveEdgeGeometry): string {
  switch (geometry.kind) {
    case 'QUADRATIC':
      return `M ${geometry.x0} ${geometry.y0} Q ${geometry.cx} ${geometry.cy} ${geometry.x1} ${geometry.y1}`;
    case 'CUBIC':
      return `M ${geometry.x0} ${geometry.y0} C ${geometry.c1x} ${geometry.c1y}, ${geometry.c2x} ${geometry.c2y}, ${geometry.x1} ${geometry.y1}`;
    default: {
      const exhaustive: never = geometry;
      return exhaustive;
    }
  }
}

function evaluateEdgePoint(
  geometry: EdgeGeometry,
  rawT: number,
): { readonly x: number; readonly y: number } {
  const t = Math.max(0, Math.min(1, rawT));
  const u = 1 - t;
  switch (geometry.kind) {
    case 'LINE':
      return {
        x: geometry.x0 + (geometry.x1 - geometry.x0) * t,
        y: geometry.y0 + (geometry.y1 - geometry.y0) * t,
      };
    case 'QUADRATIC':
      return {
        x: u * u * geometry.x0 + 2 * u * t * geometry.cx + t * t * geometry.x1,
        y: u * u * geometry.y0 + 2 * u * t * geometry.cy + t * t * geometry.y1,
      };
    case 'CUBIC':
      return {
        x:
          u * u * u * geometry.x0 +
          3 * u * u * t * geometry.c1x +
          3 * u * t * t * geometry.c2x +
          t * t * t * geometry.x1,
        y:
          u * u * u * geometry.y0 +
          3 * u * u * t * geometry.c1y +
          3 * u * t * t * geometry.c2y +
          t * t * t * geometry.y1,
      };
    default: {
      const exhaustive: never = geometry;
      return exhaustive;
    }
  }
}

function computeTokenOpacity(rawT: number): number {
  const t = Math.max(0, Math.min(1, rawT));
  if (t < 0.12) {
    return t / 0.12;
  }
  if (t > 0.82) {
    return (1 - t) / 0.18;
  }
  return 1;
}

type RuleBadgeProps = {
  readonly rule: RuleId;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly isActive: boolean;
  readonly isRejection?: boolean;
};

const REJECTION_RULES: ReadonlySet<RuleId> = new Set([
  'R2b',
  'R4',
  'R5',
  'R12',
  'R13',
  'R14',
]);

function asSearchState(state: AutomatonState | null): SearchState | null {
  if (state === null) {
    return null;
  }

  switch (state.kind) {
    case 'ROLLBACK_SEARCH':
    case 'RELEASE_SEARCH':
      return state;
    case 'NORMAL':
    case 'REJECT':
      return null;
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

function formatActiveStateSummary(state: AutomatonState | null): {
  readonly label: string;
  readonly detail: string;
  readonly badgeClass: string;
} {
  if (state === null) {
    return {
      label: 'Idle',
      detail: 'No active run',
      badgeClass: 'bg-[#f4f4f2] text-[#5c5b59]',
    };
  }

  switch (state.kind) {
    case 'NORMAL':
      return {
        label: 'q₀',
        detail: 'Normal processing · Accepting state',
        badgeClass: 'bg-[#daed6d] text-[#101010]',
      };
    case 'ROLLBACK_SEARCH':
      return {
        label: `qRB(${state.id})`,
        detail: `Rollback ε-search for S(${state.id}) · Non-accepting`,
        badgeClass: 'bg-amber-100 text-amber-950',
      };
    case 'RELEASE_SEARCH':
      return {
        label: `qRL(${state.id})`,
        detail: `Release ε-search for S(${state.id}) · Non-accepting`,
        badgeClass: 'bg-amber-100 text-amber-950',
      };
    case 'REJECT':
      return {
        label: 'qreject',
        detail: 'Absorbing trap state · Non-accepting',
        badgeClass: 'bg-rose-100 text-rose-950',
      };
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

function getNodeColors(
  kind: StateNodeKind,
  isActive: boolean,
): {
  readonly fill: string;
  readonly stroke: string;
  readonly textFill: string;
  readonly subFill: string;
  readonly strokeWidth: number;
} {
  if (!isActive) {
    return {
      fill: '#ffffff',
      stroke: '#101010',
      textFill: '#101010',
      subFill: '#5c5b59',
      strokeWidth: 2,
    };
  }

  switch (kind) {
    case 'NORMAL':
      return {
        fill: '#131413',
        stroke: '#daed6d',
        textFill: '#ffffff',
        subFill: '#daed6d',
        strokeWidth: 3.5,
      };
    case 'ROLLBACK_SEARCH':
    case 'RELEASE_SEARCH':
      return {
        fill: '#131413',
        stroke: '#f59e0b',
        textFill: '#ffffff',
        subFill: '#fcd34d',
        strokeWidth: 3.5,
      };
    case 'REJECT':
      return {
        fill: '#9f1239',
        stroke: '#fda4af',
        textFill: '#ffffff',
        subFill: '#ffe4e6',
        strokeWidth: 3.5,
      };
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

function RuleBadge({
  rule,
  label,
  x,
  y,
  width,
  isActive,
  isRejection = false,
}: RuleBadgeProps) {
  let fill = '#ffffff';
  let stroke = 'rgba(16, 16, 16, 0.16)';
  let textFill = '#2c2b29';

  if (isActive) {
    if (isRejection) {
      fill = '#9f1239';
      stroke = '#881337';
      textFill = '#ffffff';
    } else {
      fill = '#101010';
      stroke = '#101010';
      textFill = '#daed6d';
    }
  }

  return (
    <g
      data-rule={rule}
      data-active={isActive ? 'true' : 'false'}
      data-rejection={isRejection ? 'true' : 'false'}
    >
      <rect
        className="tx-svg-rule-rect"
        x={x}
        y={y}
        width={width}
        height={24}
        rx={12}
        fill={fill}
        stroke={stroke}
        strokeWidth={isActive ? 2 : 1}
      />
      <text
        className="tx-svg-rule-text"
        x={x + width / 2}
        y={y + 16}
        textAnchor="middle"
        fill={textFill}
        fontSize={11.8}
        fontWeight={isActive ? 700 : 600}
        fontFamily="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
      >
        {label}
      </text>
    </g>
  );
}

export function StateDiagram({
  activeState,
  activeRule,
  transitionFromState = null,
  isPlaying = false,
  frameIndex,
  embedded = false,
}: StateDiagramProps & { readonly embedded?: boolean }) {
  const baseId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const haloRef = useRef<SVGCircleElement | null>(null);
  const tokenRef = useRef<SVGCircleElement | null>(null);
  const tokenGlowRef = useRef<SVGCircleElement | null>(null);
  const titleId = `${baseId}-diagram-title`;
  const descId = `${baseId}-diagram-desc`;
  const headingId = `${baseId}-diagram-heading`;
  const defaultMarkerId = `${baseId}-arrow-default`;
  const activeMarkerId = `${baseId}-arrow-active`;
  const rejectMarkerId = `${baseId}-arrow-reject`;

  const stateSummary = formatActiveStateSummary(activeState);
  const namedSearchState =
    activeState === null
      ? null
      : (asSearchState(activeState) ?? asSearchState(transitionFromState));
  const rbTarget =
    namedSearchState?.kind === 'ROLLBACK_SEARCH' ? namedSearchState.id : 'x';
  const rlTarget =
    namedSearchState?.kind === 'RELEASE_SEARCH' ? namedSearchState.id : 'x';

  const isEdgeActive = (rules: readonly RuleId[]): boolean =>
    activeRule !== null && rules.includes(activeRule);

  const edgeStroke = (
    rules: readonly RuleId[],
    isRejectEdge = false,
  ): string => {
    if (!isEdgeActive(rules)) {
      return '#52504e';
    }
    return isRejectEdge ? '#be123c' : '#101010';
  };

  const edgeMarker = (
    rules: readonly RuleId[],
    isRejectEdge = false,
  ): string => {
    if (!isEdgeActive(rules)) {
      return `url(#${defaultMarkerId})`;
    }
    return isRejectEdge ? `url(#${rejectMarkerId})` : `url(#${activeMarkerId})`;
  };

  const edgeWidth = (rules: readonly RuleId[]): number =>
    isEdgeActive(rules) ? 3.2 : 2.2;

  const q0Colors = getNodeColors('NORMAL', activeState?.kind === 'NORMAL');
  const qRbColors = getNodeColors(
    'ROLLBACK_SEARCH',
    activeState?.kind === 'ROLLBACK_SEARCH',
  );
  const qRlColors = getNodeColors(
    'RELEASE_SEARCH',
    activeState?.kind === 'RELEASE_SEARCH',
  );
  const qRejectColors = getNodeColors('REJECT', activeState?.kind === 'REJECT');

  const activeRuleIsRejection =
    activeRule !== null && REJECTION_RULES.has(activeRule);

  const activeStateKind = activeState?.kind ?? null;
  const activeStateId =
    activeState !== null && 'id' in activeState ? activeState.id : null;
  const haloSpec =
    activeStateKind !== null ? STATE_NODE_GEOMETRY[activeStateKind] : null;
  const tokenStart =
    activeRule !== null
      ? evaluateEdgePoint(RULE_EDGE_GEOMETRY[activeRule], 0)
      : null;
  const tokenColor = activeRuleIsRejection ? '#be123c' : '#101010';
  const tokenGlowColor = activeRuleIsRejection ? '#fda4af' : '#daed6d';

  useEffect(() => {
    if (activeStateKind === null && activeRule === null) {
      return;
    }
    if (prefersReducedMotion()) {
      return;
    }
    const svgEl = svgRef.current;
    if (!svgEl) {
      return;
    }

    const haloEl = haloRef.current;
    const tokenEl = tokenRef.current;
    const glowEl = tokenGlowRef.current;

    // Scope GSAP tweens to the diagram SVG so rapid seeks and unmount revert cleanly.
    const ctx = gsap.context(() => {
      if (haloEl && activeStateKind !== null) {
        const spec = STATE_NODE_GEOMETRY[activeStateKind];
        gsap.fromTo(
          haloEl,
          {
            scale: 0.92,
            opacity: 0,
            svgOrigin: `${spec.cx} ${spec.cy}`,
          },
          {
            keyframes: [
              {
                scale: 1.03,
                opacity: 0.55,
                duration: 0.14,
                ease: 'power2.out',
              },
              {
                scale: 1,
                opacity: 0.24,
                duration: 0.1,
                ease: 'power2.out',
              },
            ],
            svgOrigin: `${spec.cx} ${spec.cy}`,
          },
        );
      }

      if (tokenEl && glowEl && activeRule !== null) {
        const edgeGeom = RULE_EDGE_GEOMETRY[activeRule];
        const progress = { t: 0 };
        gsap.to(progress, {
          t: 1,
          duration: 0.26,
          ease: 'power2.inOut',
          onUpdate: () => {
            const point = evaluateEdgePoint(edgeGeom, progress.t);
            const alpha = computeTokenOpacity(progress.t);
            const cx = point.x.toFixed(2);
            const cy = point.y.toFixed(2);
            tokenEl.setAttribute('cx', cx);
            tokenEl.setAttribute('cy', cy);
            tokenEl.setAttribute('opacity', alpha.toFixed(3));
            glowEl.setAttribute('cx', cx);
            glowEl.setAttribute('cy', cy);
            glowEl.setAttribute('opacity', (alpha * 0.28).toFixed(3));
          },
          onComplete: () => {
            tokenEl.setAttribute('opacity', '0');
            glowEl.setAttribute('opacity', '0');
          },
        });
      }
    }, svgRef);

    return () => {
      ctx.revert();
      tokenEl?.setAttribute('opacity', '0');
      glowEl?.setAttribute('opacity', '0');
    };
  }, [activeStateKind, activeStateId, activeRule, frameIndex]);

  return (
    <section
      aria-labelledby={headingId}
      className={embedded ? 'flex min-h-0 flex-1 flex-col' : 'tx-card p-4'}
    >
      <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <h2
          id={headingId}
          className="text-[15px] font-semibold tracking-[-0.015em] text-[#101010]"
        >
          DPDA State Diagram
        </h2>

        <div
          aria-live={isPlaying ? 'off' : 'polite'}
          className="flex flex-wrap items-center gap-1.5 text-[11px] leading-4"
        >
          <span
            data-testid="active-state-summary"
            className={`rounded-full px-2.5 py-0.5 font-medium transition-colors duration-150 ${stateSummary.badgeClass}`}
          >
            State: {stateSummary.label} ({stateSummary.detail})
          </span>
          <span
            data-testid="active-rule-summary"
            className={`rounded-full px-2.5 py-0.5 font-medium transition-colors duration-150 ${
              activeRule === null
                ? 'bg-[#f4f4f2] text-[#5c5b59]'
                : activeRuleIsRejection
                  ? 'bg-rose-100 text-rose-950'
                  : 'bg-[#101010] text-white'
            }`}
          >
            Rule: {activeRule ?? 'None'}
          </span>
        </div>
      </div>

      <div
        role="region"
        aria-label="DPDA state transition diagram"
        tabIndex={0}
        className={
          embedded
            ? 'tx-diagram-well flex min-h-0 flex-1 items-center justify-center overflow-x-auto border border-black/[0.06] p-1.5 lg:overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010]'
            : 'tx-diagram-well overflow-x-auto border border-black/[0.08] p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010]'
        }
      >
        <svg
          ref={svgRef}
          viewBox="0 0 956 520"
          role="img"
          aria-labelledby={`${titleId} ${descId}`}
          className={
            embedded
              ? 'h-auto w-full min-w-[520px] lg:h-full lg:max-h-full lg:min-w-0'
              : 'h-auto w-full min-w-[520px] lg:min-w-0'
          }
        >
          <title id={titleId}>
            TxGuard Deterministic Pushdown Automaton State Diagram
          </title>
          <desc id={descId}>
            {`States q0 (accepting, double circle), qRB(${rbTarget}), qRL(${rlTarget}), and qreject (trap with R14). Current state: ${stateSummary.label}. Active rule: ${activeRule ?? 'none'}.`}
          </desc>

          <defs>
            <marker
              id={defaultMarkerId}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#52504e" />
            </marker>
            <marker
              id={activeMarkerId}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#101010" />
            </marker>
            <marker
              id={rejectMarkerId}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#be123c" />
            </marker>
          </defs>

          {/* Initial start arrow into q₀ */}
          <g data-edge="start">
            <line
              x1="44"
              y1="260"
              x2="115"
              y2="260"
              stroke="#101010"
              strokeWidth={2}
              markerEnd={`url(#${activeMarkerId})`}
            />
            <text
              x="76"
              y="246"
              textAnchor="middle"
              fill="#5c5b59"
              fontSize={14}
              fontWeight={600}
              fontFamily="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              start
            </text>
          </g>

          {/* q₀ self-loop: R1, R2a, R3 */}
          <g
            data-edge="q0-self"
            data-active={isEdgeActive(['R1', 'R2a', 'R3']) ? 'true' : 'false'}
          >
            <path
              className="tx-svg-edge"
              d={formatCurvePath(EDGES.q0Self)}
              fill="none"
              stroke={edgeStroke(['R1', 'R2a', 'R3'])}
              strokeWidth={edgeWidth(['R1', 'R2a', 'R3'])}
              markerEnd={edgeMarker(['R1', 'R2a', 'R3'])}
            />
            <RuleBadge
              rule="R1"
              label="R1: BEGIN, X → Push B"
              x={10}
              y={8}
              width={210}
              isActive={activeRule === 'R1'}
            />
            <RuleBadge
              rule="R2a"
              label="R2a: SAVE(x), B|S(y) → Push S(x)"
              x={10}
              y={40}
              width={262}
              isActive={activeRule === 'R2a'}
            />
            <RuleBadge
              rule="R3"
              label="R3: COMMIT, B → Pop B"
              x={10}
              y={72}
              width={202}
              isActive={activeRule === 'R3'}
            />
          </g>

          {/* q₀ → qRB(x): R6 */}
          <g
            data-edge="q0-to-qRB"
            data-active={isEdgeActive(['R6']) ? 'true' : 'false'}
          >
            <path
              className="tx-svg-edge"
              d={formatCurvePath(EDGES.q0ToQrb)}
              fill="none"
              stroke={edgeStroke(['R6'])}
              strokeWidth={edgeWidth(['R6'])}
              markerEnd={edgeMarker(['R6'])}
            />
            <RuleBadge
              rule="R6"
              label={`R6: ROLLBACK(${rbTarget}), X → None`}
              x={234}
              y={70}
              width={204}
              isActive={activeRule === 'R6'}
            />
          </g>

          {/* qRB(x) → q₀: R8 */}
          <g
            data-edge="qRB-to-q0"
            data-active={isEdgeActive(['R8']) ? 'true' : 'false'}
          >
            <path
              className="tx-svg-edge"
              d={formatCurvePath(EDGES.qrbToQ0)}
              fill="none"
              stroke={edgeStroke(['R8'])}
              strokeWidth={edgeWidth(['R8'])}
              markerEnd={edgeMarker(['R8'])}
            />
            <RuleBadge
              rule="R8"
              label={`R8: ε, S(${rbTarget}) → Retain`}
              x={249}
              y={147}
              width={168}
              isActive={activeRule === 'R8'}
            />
          </g>

          {/* qRB(x) self-loop: R9 */}
          <g
            data-edge="qRB-self"
            data-active={isEdgeActive(['R9']) ? 'true' : 'false'}
          >
            <path
              className="tx-svg-edge"
              d={formatCurvePath(EDGES.qrbSelf)}
              fill="none"
              stroke={edgeStroke(['R9'])}
              strokeWidth={edgeWidth(['R9'])}
              markerEnd={edgeMarker(['R9'])}
            />
            <RuleBadge
              rule="R9"
              label={`R9: ε, S(y) [y≠${rbTarget}] → Pop`}
              x={360}
              y={6}
              width={216}
              isActive={activeRule === 'R9'}
            />
          </g>

          {/* q₀ → qRL(x): R7 */}
          <g
            data-edge="q0-to-qRL"
            data-active={isEdgeActive(['R7']) ? 'true' : 'false'}
          >
            <path
              className="tx-svg-edge"
              d={formatCurvePath(EDGES.q0ToQrl)}
              fill="none"
              stroke={edgeStroke(['R7'])}
              strokeWidth={edgeWidth(['R7'])}
              markerEnd={edgeMarker(['R7'])}
            />
            <RuleBadge
              rule="R7"
              label={`R7: RELEASE(${rlTarget}), X → None`}
              x={234}
              y={424}
              width={204}
              isActive={activeRule === 'R7'}
            />
          </g>

          {/* qRL(x) → q₀: R10 */}
          <g
            data-edge="qRL-to-q0"
            data-active={isEdgeActive(['R10']) ? 'true' : 'false'}
          >
            <path
              className="tx-svg-edge"
              d={formatCurvePath(EDGES.qrlToQ0)}
              fill="none"
              stroke={edgeStroke(['R10'])}
              strokeWidth={edgeWidth(['R10'])}
              markerEnd={edgeMarker(['R10'])}
            />
            <RuleBadge
              rule="R10"
              label={`R10: ε, S(${rlTarget}) → Pop S(${rlTarget})`}
              x={249}
              y={349}
              width={168}
              isActive={activeRule === 'R10'}
            />
          </g>

          {/* qRL(x) self-loop: R11 */}
          <g
            data-edge="qRL-self"
            data-active={isEdgeActive(['R11']) ? 'true' : 'false'}
          >
            <path
              className="tx-svg-edge"
              d={formatCurvePath(EDGES.qrlSelf)}
              fill="none"
              stroke={edgeStroke(['R11'])}
              strokeWidth={edgeWidth(['R11'])}
              markerEnd={edgeMarker(['R11'])}
            />
            <RuleBadge
              rule="R11"
              label={`R11: ε, S(y) [y≠${rlTarget}] → Pop`}
              x={358}
              y={486}
              width={220}
              isActive={activeRule === 'R11'}
            />
          </g>

          {/* q₀ → qreject: R2b, R4, R5 */}
          <g
            data-edge="q0-to-qreject"
            data-active={isEdgeActive(['R2b', 'R4', 'R5']) ? 'true' : 'false'}
          >
            <line
              className="tx-svg-edge"
              x1={EDGES.q0ToQreject.x0}
              y1={EDGES.q0ToQreject.y0}
              x2={EDGES.q0ToQreject.x1}
              y2={EDGES.q0ToQreject.y1}
              stroke={edgeStroke(['R2b', 'R4', 'R5'], true)}
              strokeWidth={edgeWidth(['R2b', 'R4', 'R5'])}
              markerEnd={edgeMarker(['R2b', 'R4', 'R5'], true)}
            />
            <RuleBadge
              rule="R2b"
              label="R2b: SAVE(x), Z₀ → Reject"
              x={390}
              y={200}
              width={200}
              isActive={activeRule === 'R2b'}
              isRejection
            />
            <RuleBadge
              rule="R4"
              label="R4: COMMIT, S(y) → Reject"
              x={390}
              y={228}
              width={200}
              isActive={activeRule === 'R4'}
              isRejection
            />
            <RuleBadge
              rule="R5"
              label="R5: COMMIT, Z₀ → Reject"
              x={390}
              y={268}
              width={200}
              isActive={activeRule === 'R5'}
              isRejection
            />
          </g>

          {/* qRB(x) → qreject: R12 */}
          <g
            data-edge="qRB-to-qreject"
            data-active={isEdgeActive(['R12']) ? 'true' : 'false'}
          >
            <line
              className="tx-svg-edge"
              x1={EDGES.qrbToQreject.x0}
              y1={EDGES.qrbToQreject.y0}
              x2={EDGES.qrbToQreject.x1}
              y2={EDGES.qrbToQreject.y1}
              stroke={edgeStroke(['R12'], true)}
              strokeWidth={edgeWidth(['R12'])}
              markerEnd={edgeMarker(['R12'], true)}
            />
            <RuleBadge
              rule="R12"
              label="R12: ε, B|Z₀ → Reject"
              x={538}
              y={126}
              width={196}
              isActive={activeRule === 'R12'}
              isRejection
            />
          </g>

          {/* qRL(x) → qreject: R13 */}
          <g
            data-edge="qRL-to-qreject"
            data-active={isEdgeActive(['R13']) ? 'true' : 'false'}
          >
            <line
              className="tx-svg-edge"
              x1={EDGES.qrlToQreject.x0}
              y1={EDGES.qrlToQreject.y0}
              x2={EDGES.qrlToQreject.x1}
              y2={EDGES.qrlToQreject.y1}
              stroke={edgeStroke(['R13'], true)}
              strokeWidth={edgeWidth(['R13'])}
              markerEnd={edgeMarker(['R13'], true)}
            />
            <RuleBadge
              rule="R13"
              label="R13: ε, B|Z₀ → Reject"
              x={538}
              y={368}
              width={196}
              isActive={activeRule === 'R13'}
              isRejection
            />
          </g>

          {/* qreject self-loop: R14 trap */}
          <g
            data-edge="qreject-self"
            data-active={isEdgeActive(['R14']) ? 'true' : 'false'}
          >
            <path
              className="tx-svg-edge"
              d={formatCurvePath(EDGES.qrejectSelf)}
              fill="none"
              stroke={edgeStroke(['R14'], true)}
              strokeWidth={edgeWidth(['R14'])}
              markerEnd={edgeMarker(['R14'], true)}
            />
            <RuleBadge
              rule="R14"
              label="R14: a ∈ Σ, X → Trap"
              x={772}
              y={192}
              width={176}
              isActive={activeRule === 'R14'}
              isRejection
            />
          </g>

          {/* Decorative active state halo ring behind state nodes */}
          <g data-diagram-motion-back="true" aria-hidden="true">
            {haloSpec ? (
              <circle
                ref={haloRef}
                data-motion-halo="true"
                cx={haloSpec.cx}
                cy={haloSpec.cy}
                r={haloSpec.haloR}
                fill={haloSpec.haloColor}
                fillOpacity={0.32}
                stroke={haloSpec.haloColor}
                strokeWidth={2}
                opacity={0.24}
              />
            ) : null}
          </g>

          {/* Node: q₀ (accepting double circle) */}
          <g
            data-state-node="NORMAL"
            data-accepting="true"
            data-active={activeState?.kind === 'NORMAL' ? 'true' : 'false'}
          >
            <circle
              className="tx-svg-node-circle"
              cx={STATE_NODE_GEOMETRY.NORMAL.cx}
              cy={STATE_NODE_GEOMETRY.NORMAL.cy}
              r={STATE_NODE_GEOMETRY.NORMAL.r}
              fill={q0Colors.fill}
              stroke={q0Colors.stroke}
              strokeWidth={q0Colors.strokeWidth}
            />
            <circle
              className="tx-svg-node-circle"
              cx={STATE_NODE_GEOMETRY.NORMAL.cx}
              cy={STATE_NODE_GEOMETRY.NORMAL.cy}
              r="37"
              fill="none"
              stroke={
                activeState?.kind === 'NORMAL' ? '#daed6d' : q0Colors.stroke
              }
              strokeWidth={1.75}
            />
            <text
              className="tx-svg-node-text"
              x={STATE_NODE_GEOMETRY.NORMAL.cx}
              y={STATE_NODE_GEOMETRY.NORMAL.cy - 3}
              textAnchor="middle"
              fill={q0Colors.textFill}
              fontSize={22}
              fontWeight={700}
              fontFamily="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              q₀
            </text>
            <text
              className="tx-svg-node-text"
              x={STATE_NODE_GEOMETRY.NORMAL.cx}
              y={STATE_NODE_GEOMETRY.NORMAL.cy + 16}
              textAnchor="middle"
              fill={q0Colors.subFill}
              fontSize={12}
              fontWeight={600}
              fontFamily="'IBM Plex Sans', system-ui, sans-serif"
            >
              Accepting
            </text>
          </g>

          {/* Node: qRB(x) */}
          <g
            data-state-node="ROLLBACK_SEARCH"
            data-accepting="false"
            data-active={
              activeState?.kind === 'ROLLBACK_SEARCH' ? 'true' : 'false'
            }
          >
            <circle
              className="tx-svg-node-circle"
              cx={STATE_NODE_GEOMETRY.ROLLBACK_SEARCH.cx}
              cy={STATE_NODE_GEOMETRY.ROLLBACK_SEARCH.cy}
              r={STATE_NODE_GEOMETRY.ROLLBACK_SEARCH.r}
              fill={qRbColors.fill}
              stroke={qRbColors.stroke}
              strokeWidth={qRbColors.strokeWidth}
            />
            <text
              className="tx-svg-node-text"
              x={STATE_NODE_GEOMETRY.ROLLBACK_SEARCH.cx}
              y={STATE_NODE_GEOMETRY.ROLLBACK_SEARCH.cy - 3}
              textAnchor="middle"
              fill={qRbColors.textFill}
              fontSize={18}
              fontWeight={700}
              fontFamily="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              {`qRB(${rbTarget})`}
            </text>
            <text
              className="tx-svg-node-text"
              x={STATE_NODE_GEOMETRY.ROLLBACK_SEARCH.cx}
              y={STATE_NODE_GEOMETRY.ROLLBACK_SEARCH.cy + 16}
              textAnchor="middle"
              fill={qRbColors.subFill}
              fontSize={11.5}
              fontWeight={500}
              fontFamily="'IBM Plex Sans', system-ui, sans-serif"
            >
              Rollback ε
            </text>
          </g>

          {/* Node: qRL(x) */}
          <g
            data-state-node="RELEASE_SEARCH"
            data-accepting="false"
            data-active={
              activeState?.kind === 'RELEASE_SEARCH' ? 'true' : 'false'
            }
          >
            <circle
              className="tx-svg-node-circle"
              cx={STATE_NODE_GEOMETRY.RELEASE_SEARCH.cx}
              cy={STATE_NODE_GEOMETRY.RELEASE_SEARCH.cy}
              r={STATE_NODE_GEOMETRY.RELEASE_SEARCH.r}
              fill={qRlColors.fill}
              stroke={qRlColors.stroke}
              strokeWidth={qRlColors.strokeWidth}
            />
            <text
              className="tx-svg-node-text"
              x={STATE_NODE_GEOMETRY.RELEASE_SEARCH.cx}
              y={STATE_NODE_GEOMETRY.RELEASE_SEARCH.cy - 3}
              textAnchor="middle"
              fill={qRlColors.textFill}
              fontSize={18}
              fontWeight={700}
              fontFamily="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              {`qRL(${rlTarget})`}
            </text>
            <text
              className="tx-svg-node-text"
              x={STATE_NODE_GEOMETRY.RELEASE_SEARCH.cx}
              y={STATE_NODE_GEOMETRY.RELEASE_SEARCH.cy + 16}
              textAnchor="middle"
              fill={qRlColors.subFill}
              fontSize={11.5}
              fontWeight={500}
              fontFamily="'IBM Plex Sans', system-ui, sans-serif"
            >
              Release ε
            </text>
          </g>

          {/* Node: qreject */}
          <g
            data-state-node="REJECT"
            data-accepting="false"
            data-active={activeState?.kind === 'REJECT' ? 'true' : 'false'}
          >
            <circle
              className="tx-svg-node-circle"
              cx={STATE_NODE_GEOMETRY.REJECT.cx}
              cy={STATE_NODE_GEOMETRY.REJECT.cy}
              r={STATE_NODE_GEOMETRY.REJECT.r}
              fill={qRejectColors.fill}
              stroke={qRejectColors.stroke}
              strokeWidth={qRejectColors.strokeWidth}
            />
            <text
              className="tx-svg-node-text"
              x={STATE_NODE_GEOMETRY.REJECT.cx}
              y={STATE_NODE_GEOMETRY.REJECT.cy - 3}
              textAnchor="middle"
              fill={qRejectColors.textFill}
              fontSize={18}
              fontWeight={700}
              fontFamily="'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              qreject
            </text>
            <text
              className="tx-svg-node-text"
              x={STATE_NODE_GEOMETRY.REJECT.cx}
              y={STATE_NODE_GEOMETRY.REJECT.cy + 16}
              textAnchor="middle"
              fill={qRejectColors.subFill}
              fontSize={11.5}
              fontWeight={600}
              fontFamily="'IBM Plex Sans', system-ui, sans-serif"
            >
              Trap / Reject
            </text>
          </g>

          {/* Decorative traveling edge token in front of state nodes */}
          <g data-diagram-motion-front="true" aria-hidden="true">
            {activeRule !== null && tokenStart !== null ? (
              <>
                <circle
                  ref={tokenGlowRef}
                  data-motion-token-glow="true"
                  cx={tokenStart.x}
                  cy={tokenStart.y}
                  r={11}
                  fill={tokenGlowColor}
                  opacity={0}
                />
                <circle
                  ref={tokenRef}
                  data-motion-token="true"
                  cx={tokenStart.x}
                  cy={tokenStart.y}
                  r={6}
                  fill={tokenColor}
                  opacity={0}
                />
              </>
            ) : null}
          </g>
        </svg>
      </div>
    </section>
  );
}

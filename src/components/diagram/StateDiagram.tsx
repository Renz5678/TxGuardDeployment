/*
 * Inline SVG textbook DPDA diagram for TxGuard (q0, qRB(x), qRL(x), qreject).
 * Invariant: RuleBadge boxes are placed clear of all state circles, edge paths, and sibling badges.
 */
import { useId } from 'react';
import type {
  AutomatonState,
  RuleId,
  SearchState,
} from '../../engine/types.ts';
import type { StateDiagramProps } from '../../stores/types.ts';

type StateNodeKind = AutomatonState['kind'];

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
      badgeClass: 'bg-slate-100 text-slate-800',
    };
  }

  switch (state.kind) {
    case 'NORMAL':
      return {
        label: 'q₀',
        detail: 'Normal processing · Accepting state',
        badgeClass: 'bg-emerald-100 text-emerald-900',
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
      stroke: '#334155',
      textFill: '#0f172a',
      subFill: '#475569',
      strokeWidth: 2,
    };
  }

  switch (kind) {
    case 'NORMAL':
      return {
        fill: '#ecfdf5',
        stroke: '#047857',
        textFill: '#064e3b',
        subFill: '#065f46',
        strokeWidth: 3,
      };
    case 'ROLLBACK_SEARCH':
    case 'RELEASE_SEARCH':
      return {
        fill: '#fffbeb',
        stroke: '#b45309',
        textFill: '#78350f',
        subFill: '#92400e',
        strokeWidth: 3,
      };
    case 'REJECT':
      return {
        fill: '#fff1f2',
        stroke: '#be123c',
        textFill: '#881337',
        subFill: '#9f1239',
        strokeWidth: 3,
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
  let fill = '#f8fafc';
  let stroke = '#cbd5e1';
  let textFill = '#1e293b';

  if (isActive) {
    if (isRejection) {
      fill = '#ffe4e6';
      stroke = '#be123c';
      textFill = '#881337';
    } else {
      fill = '#dbeafe';
      stroke = '#1d4ed8';
      textFill = '#1e3a8a';
    }
  }

  return (
    <g
      data-rule={rule}
      data-active={isActive ? 'true' : 'false'}
      data-rejection={isRejection ? 'true' : 'false'}
    >
      <rect
        x={x}
        y={y}
        width={width}
        height={22}
        rx={5}
        fill={fill}
        stroke={stroke}
        strokeWidth={isActive ? 2 : 1}
      />
      <text
        x={x + width / 2}
        y={y + 15}
        textAnchor="middle"
        fill={textFill}
        fontSize={11}
        fontWeight={isActive ? 700 : 500}
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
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
}: StateDiagramProps) {
  const baseId = useId();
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
      return '#64748b';
    }
    return isRejectEdge ? '#be123c' : '#1d4ed8';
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
    isEdgeActive(rules) ? 2.75 : 1.75;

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

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id={headingId} className="text-base font-semibold text-slate-900">
            DPDA State Diagram
          </h2>
          <p className="text-xs text-slate-600">
            Q = &#123;q₀, qreject&#125; ∪ &#123;qRB(x), qRL(x) : x ∈ ID&#125;, F
            = &#123;q₀&#125;
          </p>
        </div>

        <div
          aria-live={isPlaying ? 'off' : 'polite'}
          className="flex flex-wrap items-center gap-2 text-xs"
        >
          <span
            data-testid="active-state-summary"
            className={`rounded px-2.5 py-1 font-medium ${stateSummary.badgeClass}`}
          >
            State: {stateSummary.label} ({stateSummary.detail})
          </span>
          <span
            data-testid="active-rule-summary"
            className={`rounded px-2.5 py-1 font-medium ${
              activeRule === null
                ? 'bg-slate-100 text-slate-800'
                : activeRuleIsRejection
                  ? 'bg-rose-100 text-rose-950'
                  : 'bg-blue-100 text-blue-950'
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
        className="overflow-x-auto rounded border border-slate-200 bg-slate-50/60 p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        <svg
          viewBox="0 0 956 520"
          role="img"
          aria-labelledby={`${titleId} ${descId}`}
          className="h-auto w-full min-w-[640px]"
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
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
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
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#1d4ed8" />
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
              stroke="#334155"
              strokeWidth={2}
              markerEnd={`url(#${defaultMarkerId})`}
            />
            <text
              x="76"
              y="248"
              textAnchor="middle"
              fill="#334155"
              fontSize={12}
              fontWeight={600}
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
              d="M 136 225 C 102 142, 198 142, 178 214"
              fill="none"
              stroke={edgeStroke(['R1', 'R2a', 'R3'])}
              strokeWidth={edgeWidth(['R1', 'R2a', 'R3'])}
              markerEnd={edgeMarker(['R1', 'R2a', 'R3'])}
            />
            <RuleBadge
              rule="R1"
              label="R1: BEGIN, X → Push B"
              x={16}
              y={16}
              width={216}
              isActive={activeRule === 'R1'}
            />
            <RuleBadge
              rule="R2a"
              label="R2a: SAVE(x), B|S(y) → Push S(x)"
              x={16}
              y={42}
              width={236}
              isActive={activeRule === 'R2a'}
            />
            <RuleBadge
              rule="R3"
              label="R3: COMMIT, B → Pop B"
              x={16}
              y={68}
              width={216}
              isActive={activeRule === 'R3'}
            />
          </g>

          {/* q₀ → qRB(x): R6 */}
          <g
            data-edge="q0-to-qRB"
            data-active={isEdgeActive(['R6']) ? 'true' : 'false'}
          >
            <path
              d="M 186 220 Q 238 88 429 116"
              fill="none"
              stroke={edgeStroke(['R6'])}
              strokeWidth={edgeWidth(['R6'])}
              markerEnd={edgeMarker(['R6'])}
            />
            <RuleBadge
              rule="R6"
              label={`R6: ROLLBACK(${rbTarget}), X → None`}
              x={238}
              y={74}
              width={194}
              isActive={activeRule === 'R6'}
            />
          </g>

          {/* qRB(x) → q₀: R8 */}
          <g
            data-edge="qRB-to-q0"
            data-active={isEdgeActive(['R8']) ? 'true' : 'false'}
          >
            <path
              d="M 440 160 Q 355 232 208 246"
              fill="none"
              stroke={edgeStroke(['R8'])}
              strokeWidth={edgeWidth(['R8'])}
              markerEnd={edgeMarker(['R8'])}
            />
            <RuleBadge
              rule="R8"
              label={`R8: ε, S(${rbTarget}) → Retain`}
              x={244}
              y={154}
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
              d="M 446 94 C 425 34, 515 34, 494 94"
              fill="none"
              stroke={edgeStroke(['R9'])}
              strokeWidth={edgeWidth(['R9'])}
              markerEnd={edgeMarker(['R9'])}
            />
            <RuleBadge
              rule="R9"
              label={`R9: ε, S(y) [y≠${rbTarget}] → Pop`}
              x={364}
              y={16}
              width={212}
              isActive={activeRule === 'R9'}
            />
          </g>

          {/* q₀ → qRL(x): R7 */}
          <g
            data-edge="q0-to-qRL"
            data-active={isEdgeActive(['R7']) ? 'true' : 'false'}
          >
            <path
              d="M 186 300 Q 238 432 429 404"
              fill="none"
              stroke={edgeStroke(['R7'])}
              strokeWidth={edgeWidth(['R7'])}
              markerEnd={edgeMarker(['R7'])}
            />
            <RuleBadge
              rule="R7"
              label={`R7: RELEASE(${rlTarget}), X → None`}
              x={238}
              y={424}
              width={194}
              isActive={activeRule === 'R7'}
            />
          </g>

          {/* qRL(x) → q₀: R10 */}
          <g
            data-edge="qRL-to-q0"
            data-active={isEdgeActive(['R10']) ? 'true' : 'false'}
          >
            <path
              d="M 440 360 Q 355 288 208 274"
              fill="none"
              stroke={edgeStroke(['R10'])}
              strokeWidth={edgeWidth(['R10'])}
              markerEnd={edgeMarker(['R10'])}
            />
            <RuleBadge
              rule="R10"
              label={`R10: ε, S(${rlTarget}) → Pop S(${rlTarget})`}
              x={238}
              y={344}
              width={174}
              isActive={activeRule === 'R10'}
            />
          </g>

          {/* qRL(x) self-loop: R11 */}
          <g
            data-edge="qRL-self"
            data-active={isEdgeActive(['R11']) ? 'true' : 'false'}
          >
            <path
              d="M 446 426 C 425 486, 515 486, 494 426"
              fill="none"
              stroke={edgeStroke(['R11'])}
              strokeWidth={edgeWidth(['R11'])}
              markerEnd={edgeMarker(['R11'])}
            />
            <RuleBadge
              rule="R11"
              label={`R11: ε, S(y) [y≠${rlTarget}] → Pop`}
              x={364}
              y={482}
              width={212}
              isActive={activeRule === 'R11'}
            />
          </g>

          {/* q₀ → qreject: R2b, R4, R5 */}
          <g
            data-edge="q0-to-qreject"
            data-active={isEdgeActive(['R2b', 'R4', 'R5']) ? 'true' : 'false'}
          >
            <line
              x1="211"
              y1="260"
              x2="668"
              y2="260"
              stroke={edgeStroke(['R2b', 'R4', 'R5'], true)}
              strokeWidth={edgeWidth(['R2b', 'R4', 'R5'])}
              markerEnd={edgeMarker(['R2b', 'R4', 'R5'], true)}
            />
            <RuleBadge
              rule="R2b"
              label="R2b: SAVE(x), Z₀ → Reject"
              x={385}
              y={202}
              width={196}
              isActive={activeRule === 'R2b'}
              isRejection
            />
            <RuleBadge
              rule="R4"
              label="R4: COMMIT, S(y) → Reject"
              x={385}
              y={228}
              width={196}
              isActive={activeRule === 'R4'}
              isRejection
            />
            <RuleBadge
              rule="R5"
              label="R5: COMMIT, Z₀ → Reject"
              x={385}
              y={270}
              width={196}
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
              x1="509"
              y1="148"
              x2="676"
              y2="239"
              stroke={edgeStroke(['R12'], true)}
              strokeWidth={edgeWidth(['R12'])}
              markerEnd={edgeMarker(['R12'], true)}
            />
            <RuleBadge
              rule="R12"
              label="R12: ε, B|Z₀ → Reject"
              x={542}
              y={132}
              width={176}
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
              x1="509"
              y1="372"
              x2="676"
              y2="281"
              stroke={edgeStroke(['R13'], true)}
              strokeWidth={edgeWidth(['R13'])}
              markerEnd={edgeMarker(['R13'], true)}
            />
            <RuleBadge
              rule="R13"
              label="R13: ε, B|Z₀ → Reject"
              x={542}
              y={366}
              width={176}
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
              d="M 754 238 C 806 208, 806 312, 754 282"
              fill="none"
              stroke={edgeStroke(['R14'], true)}
              strokeWidth={edgeWidth(['R14'])}
              markerEnd={edgeMarker(['R14'], true)}
            />
            <RuleBadge
              rule="R14"
              label="R14: a ∈ Σ, X → Trap"
              x={800}
              y={249}
              width={148}
              isActive={activeRule === 'R14'}
              isRejection
            />
          </g>

          {/* Node: q₀ (accepting double circle) */}
          <g
            data-state-node="NORMAL"
            data-accepting="true"
            data-active={activeState?.kind === 'NORMAL' ? 'true' : 'false'}
          >
            <circle
              cx="165"
              cy="260"
              r="44"
              fill={q0Colors.fill}
              stroke={q0Colors.stroke}
              strokeWidth={q0Colors.strokeWidth}
            />
            <circle
              cx="165"
              cy="260"
              r="37"
              fill="none"
              stroke={q0Colors.stroke}
              strokeWidth={1.75}
            />
            <text
              x="165"
              y="256"
              textAnchor="middle"
              fill={q0Colors.textFill}
              fontSize={16}
              fontWeight={700}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              q₀
            </text>
            <text
              x="165"
              y="274"
              textAnchor="middle"
              fill={q0Colors.subFill}
              fontSize={10}
              fontWeight={600}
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
              cx="470"
              cy="130"
              r="42"
              fill={qRbColors.fill}
              stroke={qRbColors.stroke}
              strokeWidth={qRbColors.strokeWidth}
            />
            <text
              x="470"
              y="126"
              textAnchor="middle"
              fill={qRbColors.textFill}
              fontSize={15}
              fontWeight={700}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              {`qRB(${rbTarget})`}
            </text>
            <text
              x="470"
              y="144"
              textAnchor="middle"
              fill={qRbColors.subFill}
              fontSize={10}
              fontWeight={500}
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
              cx="470"
              cy="390"
              r="42"
              fill={qRlColors.fill}
              stroke={qRlColors.stroke}
              strokeWidth={qRlColors.strokeWidth}
            />
            <text
              x="470"
              y="386"
              textAnchor="middle"
              fill={qRlColors.textFill}
              fontSize={15}
              fontWeight={700}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              {`qRL(${rlTarget})`}
            </text>
            <text
              x="470"
              y="404"
              textAnchor="middle"
              fill={qRlColors.subFill}
              fontSize={10}
              fontWeight={500}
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
              cx="716"
              cy="260"
              r="42"
              fill={qRejectColors.fill}
              stroke={qRejectColors.stroke}
              strokeWidth={qRejectColors.strokeWidth}
            />
            <text
              x="716"
              y="256"
              textAnchor="middle"
              fill={qRejectColors.textFill}
              fontSize={15}
              fontWeight={700}
              fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            >
              qreject
            </text>
            <text
              x="716"
              y="274"
              textAnchor="middle"
              fill={qRejectColors.subFill}
              fontSize={10}
              fontWeight={600}
            >
              Trap / Reject
            </text>
          </g>
        </svg>
      </div>
    </section>
  );
}

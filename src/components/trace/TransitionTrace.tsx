/**
 * Selectable transition trace list for recorded input and forced epsilon moves.
 * Invariant: frame k > 0 corresponds to events[k - 1] (step === k); rows are
 * memoized and windowed above 200 events so stepping updates O(1) DOM nodes.
 */
import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { RuleId, TransitionEvent } from '../../engine/types.ts';
import type { TransitionTraceProps } from '../../stores/types.ts';
import {
  formatAutomatonState,
  formatStackSnapshot,
  formatStackSymbol,
  hasPriorSearchPopsForEvent,
} from '../formatters.ts';

const TRACE_WINDOW_THRESHOLD = 200;
const TRACE_PAGE_SIZE = 100;

type TraceRowData = {
  readonly frameIndex: number;
  readonly step: number;
  readonly rule: RuleId;
  readonly triggeringLine: number;
  readonly consumedInput: boolean;
  readonly isReject: boolean;
  readonly moveLabel: string;
  readonly operationText: string;
  readonly stateTransition: string;
  readonly stackDelta: string;
  readonly stackTransition: string;
  readonly explanation: string;
};

function formatStackDelta(event: TransitionEvent): string {
  const { beforeStack, afterStack, explanationCode } = event;
  if (afterStack.length > beforeStack.length) {
    const pushed = afterStack[afterStack.length - 1];
    return pushed ? `Push ${formatStackSymbol(pushed)}` : 'Push';
  }
  if (afterStack.length < beforeStack.length) {
    const popped = beforeStack[beforeStack.length - 1];
    return popped ? `Pop ${formatStackSymbol(popped)}` : 'Pop';
  }
  if (explanationCode === 'ROLLBACK_RETAIN_TARGET') {
    const retained = afterStack[afterStack.length - 1];
    return retained ? `Retain ${formatStackSymbol(retained)}` : 'Retain';
  }
  return 'No change';
}

function formatExplanation(
  event: TransitionEvent,
  hadPriorSearchPops: boolean,
): string {
  const beforeTop = event.beforeStack[event.beforeStack.length - 1];
  const afterTop = event.afterStack[event.afterStack.length - 1];
  const beforeTopLabel = beforeTop ? formatStackSymbol(beforeTop) : 'top';
  const afterTopLabel = afterTop ? formatStackSymbol(afterTop) : 'top';
  const searchTargetLabel =
    event.beforeState.kind === 'ROLLBACK_SEARCH' ||
    event.beforeState.kind === 'RELEASE_SEARCH'
      ? `S(${event.beforeState.id})`
      : 'target savepoint';
  const inputTargetLabel =
    event.input && 'id' in event.input ? `S(${event.input.id})` : 'savepoint';
  const trimmedRaw = event.input ? event.input.raw.trim() : null;

  const { explanationCode } = event;
  switch (explanationCode) {
    case 'PUSH_TRANSACTION_BOUNDARY':
      return 'Pushed transaction boundary B onto the stack.';
    case 'PUSH_SAVEPOINT':
      return `Pushed savepoint ${afterTopLabel} onto the active transaction scope.`;
    case 'COMMIT_POP_BOUNDARY':
      return 'Committed transaction and popped boundary B.';
    case 'ENTER_ROLLBACK_SEARCH':
      return `Entered ${formatAutomatonState(event.afterState)} to search downward for ${inputTargetLabel}.`;
    case 'ENTER_RELEASE_SEARCH':
      return `Entered ${formatAutomatonState(event.afterState)} to search downward and release ${inputTargetLabel}.`;
    case 'NO_ACTIVE_TRANSACTION_FOR_SAVE':
      return `Rejected: ${trimmedRaw ?? 'SAVE'} requires an active transaction above Z₀.`;
    case 'OPEN_SAVEPOINT_BLOCKS_COMMIT':
      return `Rejected: COMMIT cannot finish while ${beforeTopLabel} remains open.`;
    case 'NO_ACTIVE_TRANSACTION_FOR_COMMIT':
      return 'Rejected: COMMIT has no active transaction boundary.';
    case 'ROLLBACK_RETAIN_TARGET':
      return `Matched ${afterTopLabel} via ε move, retained it, and returned to q₀.`;
    case 'ROLLBACK_POP_NEWER_SAVEPOINT':
      return `Popped newer savepoint ${beforeTopLabel} via ε move while searching for ${searchTargetLabel}.`;
    case 'RELEASE_POP_TARGET':
      return `Matched and popped ${beforeTopLabel} via ε move and returned to q₀.`;
    case 'RELEASE_POP_NEWER_SAVEPOINT':
      return `Popped newer savepoint ${beforeTopLabel} via ε move while searching to release ${searchTargetLabel}.`;
    case 'ROLLBACK_TARGET_NOT_IN_SCOPE':
    case 'RELEASE_TARGET_NOT_IN_SCOPE':
      return hadPriorSearchPops
        ? `Rejected via ε move at ${beforeTopLabel}: ${searchTargetLabel} was not found in the current scope; prior pops remain removed.`
        : `Rejected via ε move at ${beforeTopLabel}: ${searchTargetLabel} was not found in the current scope.`;
    case 'REJECT_ABSORB_INPUT':
      return `Absorbed ${trimmedRaw ?? 'input'} in qreject without changing the stack.`;
    default: {
      const exhaustive: never = explanationCode;
      return exhaustive;
    }
  }
}

function buildTraceRow(
  event: TransitionEvent,
  index: number,
  hadPriorSearchPops: boolean,
): TraceRowData {
  return {
    frameIndex: index + 1,
    step: event.step,
    rule: event.rule,
    triggeringLine: event.triggeringLine,
    consumedInput: event.consumedInput,
    isReject: event.afterState.kind === 'REJECT',
    moveLabel: event.consumedInput ? 'Input' : 'ε move',
    operationText: event.input ? event.input.raw.trim() : 'ε (no input)',
    stateTransition: `${formatAutomatonState(event.beforeState)} → ${formatAutomatonState(event.afterState)}`,
    stackDelta: formatStackDelta(event),
    stackTransition: `${formatStackSnapshot(event.beforeStack)} → ${formatStackSnapshot(event.afterStack)}`,
    explanation: formatExplanation(event, hadPriorSearchPops),
  };
}

function buildTraceViewData(events: readonly TransitionEvent[]): {
  readonly rows: readonly TraceRowData[];
  readonly inputCount: number;
  readonly epsilonCount: number;
} {
  let inputCount = 0;
  const rows: TraceRowData[] = [];
  for (let index = 0; index < events.length; index += 1) {
    const event = events[index];
    if (event === undefined) {
      continue;
    }
    if (event.consumedInput) {
      inputCount += 1;
    }
    rows.push(
      buildTraceRow(event, index, hasPriorSearchPopsForEvent(events, event)),
    );
  }
  return {
    rows,
    inputCount,
    epsilonCount: events.length - inputCount,
  };
}

const TransitionTraceRow = memo(function TransitionTraceRow({
  row,
  isSelected,
  onSeekFrame,
}: {
  readonly row: TraceRowData;
  readonly isSelected: boolean;
  readonly onSeekFrame: (frameIndex: number) => void;
}) {
  const rowToneClass = isSelected
    ? 'border-l-2 border-l-[#101010] bg-[#e5e5e2]'
    : row.isReject
      ? 'bg-rose-50/80 hover:bg-rose-50'
      : 'bg-transparent hover:bg-white/75';

  return (
    <li>
      <button
        type="button"
        aria-current={isSelected ? 'step' : undefined}
        onClick={() => {
          onSeekFrame(row.frameIndex);
        }}
        className={`tx-trace-row w-full px-2.5 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#101010] ${rowToneClass}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {isSelected ? (
              <span
                className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#101010]"
                aria-hidden="true"
              />
            ) : null}
            <span className="font-mono text-xs font-bold text-[#101010]">
              #{row.step}
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                row.consumedInput
                  ? 'bg-white text-[#101010]'
                  : 'bg-amber-100 text-amber-950'
              }`}
            >
              {row.moveLabel}
            </span>
            <span className="font-mono text-xs font-semibold text-[#101010]">
              {row.operationText}
            </span>
            <span className="rounded-full border border-black/[0.1] bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#101010]">
              {row.rule}
            </span>
            {row.isReject ? (
              <span className="rounded-full bg-rose-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                Reject
              </span>
            ) : null}
            {isSelected ? (
              <span className="tx-badge-enter rounded-full bg-[#101010] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                Selected
              </span>
            ) : null}
          </div>

          <span className="text-[11px] font-medium text-[#5c5b59]">
            Line {row.triggeringLine}
          </span>
        </div>

        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] leading-4 text-[#101010]">
          <span className="font-mono">{row.stateTransition}</span>
          <span className="font-semibold">{row.stackDelta}</span>
          <span className="font-mono text-[#5c5b59]">
            {row.stackTransition}
          </span>
        </div>

        <p className="mt-0.5 text-[11px] leading-4 text-[#5c5b59]">
          {row.explanation}
        </p>
      </button>
    </li>
  );
});

const PAGE_BUTTON_CLASS =
  'tx-btn rounded-full border border-black/[0.08] bg-white px-3 py-1 text-xs font-semibold text-[#101010] hover:bg-[#f4f4f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010] disabled:cursor-not-allowed disabled:opacity-40';

export function TransitionTrace({
  events,
  selectedFrameIndex,
  onSeekFrame,
}: TransitionTraceProps) {
  const headingId = useId();
  const [prevSelection, setPrevSelection] = useState<{
    readonly events: readonly TransitionEvent[];
    readonly selectedFrameIndex: number;
  }>({ events, selectedFrameIndex });
  const [manualPage, setManualPage] = useState<number | null>(null);

  if (
    prevSelection.events !== events ||
    !Object.is(prevSelection.selectedFrameIndex, selectedFrameIndex)
  ) {
    setPrevSelection({ events, selectedFrameIndex });
    setManualPage(null);
  }

  const { rows, inputCount, epsilonCount } = useMemo(
    () => buildTraceViewData(events),
    [events],
  );

  const normalizedSelectedFrameIndex =
    Number.isFinite(selectedFrameIndex) && selectedFrameIndex > 0
      ? Math.min(events.length, Math.trunc(selectedFrameIndex))
      : 0;

  const isWindowed = rows.length > TRACE_WINDOW_THRESHOLD;
  const totalPages = isWindowed ? Math.ceil(rows.length / TRACE_PAGE_SIZE) : 1;
  const defaultPage = isWindowed
    ? Math.min(
        totalPages - 1,
        normalizedSelectedFrameIndex > 0
          ? Math.floor((normalizedSelectedFrameIndex - 1) / TRACE_PAGE_SIZE)
          : 0,
      )
    : 0;

  const activePage =
    isWindowed && manualPage !== null
      ? Math.max(0, Math.min(totalPages - 1, manualPage))
      : defaultPage;

  const windowStart = isWindowed ? activePage * TRACE_PAGE_SIZE : 0;
  const windowEnd = isWindowed
    ? Math.min(rows.length, windowStart + TRACE_PAGE_SIZE)
    : rows.length;
  const visibleRows = isWindowed ? rows.slice(windowStart, windowEnd) : rows;

  const listRef = useRef<HTMLOListElement | null>(null);
  const prevScrollScopeRef = useRef<{
    readonly events: readonly TransitionEvent[];
    readonly activePage: number;
  }>({ events, activePage });

  useEffect(() => {
    const pageOrRunChanged =
      prevScrollScopeRef.current.events !== events ||
      prevScrollScopeRef.current.activePage !== activePage;
    prevScrollScopeRef.current = { events, activePage };

    const list = listRef.current;
    if (list === null) {
      return;
    }

    if (
      pageOrRunChanged ||
      manualPage !== null ||
      normalizedSelectedFrameIndex === 0
    ) {
      list.scrollTop = 0;
    }

    if (manualPage !== null || normalizedSelectedFrameIndex === 0) {
      return;
    }

    const activeRow = list.querySelector<HTMLElement>('[aria-current="step"]');
    if (activeRow === null) {
      return;
    }

    const listRect = list.getBoundingClientRect();
    const rowRect = activeRow.getBoundingClientRect();
    if (list.clientHeight <= 0 || rowRect.height <= 0) {
      return;
    }

    const rowTop = rowRect.top - listRect.top + list.scrollTop;
    const rowBottom = rowTop + rowRect.height;
    if (rowTop < list.scrollTop) {
      list.scrollTop = Math.max(0, rowTop);
    } else if (rowBottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = Math.max(0, rowBottom - list.clientHeight);
    }
  }, [activePage, events, manualPage, normalizedSelectedFrameIndex]);

  return (
    <section
      aria-labelledby={headingId}
      className="tx-card flex max-h-[28rem] flex-col p-3.5 lg:h-full lg:max-h-none"
    >
      <div className="flex shrink-0 flex-wrap items-baseline justify-between gap-1.5 border-b border-black/[0.08] pr-9 pb-2">
        <h2
          id={headingId}
          className="text-[15px] font-semibold tracking-[-0.015em] text-[#101010]"
        >
          Transition trace
        </h2>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#5c5b59]">
          <span>
            Events: {events.length} ({inputCount} input, {epsilonCount} ε)
          </span>
          <span>
            {events.length === 0
              ? 'Frame 0 (initial)'
              : normalizedSelectedFrameIndex === 0
                ? 'Viewing Frame 0 (initial)'
                : `Selected: Step ${normalizedSelectedFrameIndex} / ${events.length}`}
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="tx-well mt-2.5 px-3 py-2.5 text-xs text-[#5c5b59]">
          No transition events recorded. Frame 0 shows initial (q₀, [Z₀]).
        </p>
      ) : (
        <>
          {isWindowed ? (
            <div
              role="group"
              aria-label="Trace window navigation"
              className="tx-well mt-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs text-[#5c5b59]"
            >
              <span className="font-medium">
                Showing steps {windowStart + 1}–{windowEnd} of {rows.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={PAGE_BUTTON_CLASS}
                  disabled={activePage <= 0}
                  onClick={() => setManualPage(activePage - 1)}
                >
                  Previous 100
                </button>
                <button
                  type="button"
                  className={PAGE_BUTTON_CLASS}
                  disabled={activePage >= totalPages - 1}
                  onClick={() => setManualPage(activePage + 1)}
                >
                  Next 100
                </button>
              </div>
            </div>
          ) : null}

          <ol
            ref={listRef}
            aria-label="Transition trace events"
            className="tx-well mt-2.5 min-h-0 flex-1 divide-y divide-black/[0.06] overflow-y-auto border border-black/[0.06]"
          >
            {visibleRows.map((row) => (
              <TransitionTraceRow
                key={row.step}
                row={row}
                isSelected={normalizedSelectedFrameIndex === row.frameIndex}
                onSeekFrame={onSeekFrame}
              />
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

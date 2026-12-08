/**
 * Validation verdict and selected playback frame panel.
 * Invariants: keeps overall DPDA verdicts, INPUT_ERROR, APPLICATION_LIMIT, and
 * SOFTWARE_ERROR distinct from the selected frame, and renders all text safely.
 */
import { formatDiagnostic, type StackSnapshot } from '../../engine/index.ts';
import type { ResultPanelProps, SimulationFrame } from '../../stores/types.ts';
import {
  extractRejectionTargetId,
  formatAutomatonState,
  formatStackSnapshot,
  hasPriorSearchPopsForEvent,
} from '../formatters.ts';

function countOpenScopes(stack: StackSnapshot): {
  readonly transactions: number;
  readonly savepoints: number;
} {
  let transactions = 0;
  let savepoints = 0;

  for (const symbol of stack) {
    if (symbol.kind === 'BOUNDARY') {
      transactions += 1;
    } else if (symbol.kind === 'SAVEPOINT') {
      savepoints += 1;
    }
  }

  return { transactions, savepoints };
}

function splitDiagnosticPrefix(message: string): {
  readonly prefix: string;
  readonly body: string;
} {
  const match = /^(Line \d+ \([^)]+\):\s*)(.*)$/.exec(message);
  if (match === null) {
    return { prefix: '', body: message };
  }
  return { prefix: match[1] ?? '', body: match[2] ?? '' };
}

function renderSelectedFrame(
  frame: SimulationFrame,
  onFocusLine: (line: number) => void,
  embedded: boolean,
) {
  const maxFrameIndex = Math.max(0, frame.totalFrames - 1);
  const isSearchState =
    frame.state.kind === 'ROLLBACK_SEARCH' ||
    frame.state.kind === 'RELEASE_SEARCH';

  return (
    <div
      role="region"
      aria-label="Selected playback frame"
      className={
        embedded
          ? 'sr-only'
          : 'tx-well space-y-1.5 px-3 py-2.5 text-[12.5px] text-[#101010]'
      }
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-[12.5px] font-semibold text-[#101010] tabular-nums">
          <span className="sr-only">Selected playback frame: </span>
          Frame {frame.frameIndex} of {maxFrameIndex}
        </span>
        <span className="text-[12px] text-[#5c5b59]">
          {frame.isInitial ? 'Initial configuration' : null}
          {!frame.isInitial && frame.isFinal ? 'Final recorded frame' : null}
          {!frame.isInitial && !frame.isFinal ? 'Intermediate frame' : null}
        </span>
      </div>

      <dl className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <dt className="shrink-0 text-[#5c5b59]">State</dt>
          <dd className="min-w-0 text-right font-mono font-medium text-[#101010]">
            {formatAutomatonState(frame.state)}
            {isSearchState ? (
              <>
                <span className="sr-only"> (intermediate ε-search state)</span>
                <span
                  aria-hidden="true"
                  className="ml-1.5 font-sans text-[11px] font-medium text-amber-800"
                >
                  ε-search
                </span>
              </>
            ) : null}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="shrink-0 text-[#5c5b59]">Stack</dt>
          <dd className="min-w-0 break-words text-right font-mono text-[#101010]">
            {formatStackSnapshot(frame.stack)}
          </dd>
        </div>
      </dl>

      {frame.event !== null && frame.activeLine !== null ? (
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#101010] ring-1 ring-black/[0.08]">
              {frame.event.rule}
            </span>
            <span className="truncate font-mono text-[12.5px] text-[#5c5b59]">
              {frame.event.consumedInput ? (
                <>
                  <span className="sr-only">Input: </span>
                  {frame.event.input.raw.trim()}
                </>
              ) : (
                'Epsilon (ε) move'
              )}
            </span>
          </div>
          {embedded ? (
            <span>Line {frame.activeLine}</span>
          ) : (
            <button
              type="button"
              onClick={() => onFocusLine(frame.activeLine)}
              className="tx-btn shrink-0 rounded-full bg-white px-2 py-0.5 font-mono text-[12px] font-medium text-[#101010] ring-1 ring-black/[0.08] hover:bg-[#e5e5e2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010]"
            >
              Line {frame.activeLine}
            </button>
          )}
        </div>
      ) : (
        <p className="pt-1 text-[12.5px] text-[#5c5b59]">
          No transition fired yet at Frame 0.
        </p>
      )}
    </div>
  );
}

export function ResultPanel({
  runState,
  currentFrame,
  onFocusLine,
  embedded = false,
  spacious = false,
  onInspectDpda,
  onOpenTrace,
}: ResultPanelProps & {
  readonly embedded?: boolean;
  readonly spacious?: boolean;
  readonly onInspectDpda?: () => void;
  readonly onOpenTrace?: () => void;
}) {
  const hideCompactDetails = embedded && !spacious;
  const renderVerdict = () => {
    switch (runState.status) {
      case 'IDLE':
        return (
          <div key="IDLE" className="tx-verdict-enter space-y-1 text-[#101010]">
            <span className="inline-block rounded-full bg-[#f4f4f2] px-2.5 py-0.5 text-[11.5px] font-semibold tracking-[0.03em] text-[#5c5b59] uppercase">
              Not yet validated
            </span>
            <p className="text-[13.5px] leading-[19px] text-[#5c5b59]">
              Edit or load an example, then click Validate.
            </p>
          </div>
        );

      case 'VALIDATED': {
        const { result } = runState;
        if (result.status === 'ACCEPTED') {
          if (result.closure === 'CLOSED') {
            return (
              <div
                key="ACCEPTED-CLOSED"
                className="tx-verdict-enter space-y-1.5 text-[#101010]"
              >
                <span className="inline-block rounded-full bg-[#daed6d] px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.03em] text-[#101010] uppercase">
                  ACCEPTED · CLOSED
                </span>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-[12.5px] text-[#5c5b59] tabular-nums">
                  <span>
                    {result.processedInputCount}{' '}
                    {result.processedInputCount === 1
                      ? 'operation'
                      : 'operations'}{' '}
                    · {result.events.length}{' '}
                    {result.events.length === 1 ? 'transition' : 'transitions'}
                  </span>
                  <span className={hideCompactDetails ? 'sr-only' : undefined}>
                    Final stack:{' '}
                    <span className="font-mono font-medium text-[#101010]">
                      {formatStackSnapshot(result.finalStack)}
                    </span>
                  </span>
                </div>
                <p className="sr-only">
                  Sequence ended in accepting state q₀ with all transaction
                  scopes closed.
                </p>
              </div>
            );
          }

          const counts = countOpenScopes(result.finalStack);
          return (
            <div
              key="ACCEPTED-OPEN"
              className="tx-verdict-enter space-y-1.5 text-[#101010]"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.03em] text-amber-950 uppercase">
                  ACCEPTED · OPEN SCOPES
                </span>
                <span className="text-[12px] text-[#5c5b59] tabular-nums">
                  {result.processedInputCount}{' '}
                  {result.processedInputCount === 1
                    ? 'operation'
                    : 'operations'}{' '}
                  · {result.events.length}{' '}
                  {result.events.length === 1 ? 'transition' : 'transitions'}
                </span>
              </div>
              <p className="text-[13.5px] leading-[19px] text-[#101010]">
                Valid prefix accepted in <span className="font-mono">q₀</span>{' '}
                with {counts.transactions} open{' '}
                {counts.transactions === 1 ? 'transaction' : 'transactions'} and{' '}
                {counts.savepoints} open{' '}
                {counts.savepoints === 1 ? 'savepoint' : 'savepoints'}.
              </p>
              <p
                className={
                  hideCompactDetails
                    ? 'sr-only'
                    : 'break-words text-[12.5px] text-[#5c5b59]'
                }
              >
                Final stack:{' '}
                <span className="font-mono font-medium text-[#101010]">
                  {formatStackSnapshot(result.finalStack)}
                </span>
              </p>
            </div>
          );
        }

        const targetId = extractRejectionTargetId(result);
        const formatted = formatDiagnostic({
          code: result.rejection.code,
          line: result.rejection.line,
          rule: result.rejection.rule,
          targetId,
        });
        const lastEvent = result.events[result.events.length - 1];
        const hadPartialSearchPops =
          lastEvent !== undefined &&
          hasPriorSearchPopsForEvent(result.events, lastEvent);

        const splitMsg = splitDiagnosticPrefix(formatted.message);

        return (
          <div
            key="REJECTED"
            className="tx-verdict-enter space-y-1.5 text-[#101010]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="inline-block rounded-full bg-rose-100 px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.03em] text-rose-950 uppercase">
                  REJECTED
                </span>
                <span className="rounded-full bg-[#f4f4f2] px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#101010]">
                  {result.rejection.rule}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onFocusLine(result.rejection.line)}
                className="tx-btn rounded-full bg-[#f4f4f2] px-2.5 py-0.5 font-mono text-[12px] font-semibold text-[#101010] hover:bg-[#e5e5e2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#101010]"
              >
                Line {result.rejection.line}
              </button>
            </div>
            <p className="text-[13.5px] leading-[19px] text-[#101010]">
              {hideCompactDetails && splitMsg.prefix !== '' ? (
                <>
                  <span className="sr-only">{splitMsg.prefix}</span>
                  {splitMsg.body}
                </>
              ) : (
                formatted.message
              )}
            </p>
            {hideCompactDetails && hadPartialSearchPops ? (
              <p aria-hidden="true" className="text-[12.5px] text-rose-900">
                Partial pops remain removed.
              </p>
            ) : null}
            <p
              className={
                hideCompactDetails
                  ? 'sr-only'
                  : 'break-words text-[12.5px] text-[#5c5b59]'
              }
            >
              Remaining stack:{' '}
              <span className="font-mono text-[#101010]">
                {formatStackSnapshot(result.finalStack)}
              </span>
              {hadPartialSearchPops
                ? ' (partial pops remain removed after rejection)'
                : ''}
            </p>
          </div>
        );
      }

      case 'INPUT_ERROR':
        return (
          <div
            key="INPUT_ERROR"
            className="tx-verdict-enter space-y-1.5 text-[#101010]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.03em] text-amber-950 uppercase">
                INPUT ERROR
              </span>
              <span className="text-[12px] font-medium text-[#5c5b59] tabular-nums">
                {runState.diagnostics.length}{' '}
                {runState.diagnostics.length === 1 ? 'error' : 'errors'}
              </span>
            </div>
            <p className="text-[13.5px] leading-[19px] text-[#101010]">
              Tokenizer failed; DPDA validation did not run on a partial
              program.
            </p>
            <ul
              className={
                spacious
                  ? 'max-h-72 space-y-1.5 overflow-y-auto pt-0.5'
                  : 'max-h-24 space-y-1 overflow-y-auto pt-0.5'
              }
            >
              {runState.diagnostics.map((diagnostic, index) => (
                <li
                  key={`${diagnostic.line}-${diagnostic.code}-${index}`}
                  className="tx-well flex flex-wrap items-start justify-between gap-2 p-2 text-[12.5px] text-[#101010]"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p>{diagnostic.message}</p>
                    <code className="block truncate font-mono text-[#5c5b59]">
                      {diagnostic.raw}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFocusLine(diagnostic.line)}
                    className="tx-btn shrink-0 rounded-full bg-white px-2 py-0.5 font-mono font-semibold text-[#101010] ring-1 ring-inset ring-black/[0.1] hover:bg-[#e5e5e2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#101010]"
                  >
                    Line {diagnostic.line}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );

      case 'APPLICATION_LIMIT':
        return (
          <div
            key="APPLICATION_LIMIT"
            className="tx-verdict-enter space-y-1.5 text-[#101010]"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-block rounded-full bg-orange-100 px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.03em] text-orange-950 uppercase">
                APPLICATION LIMIT
              </span>
              <span className="font-mono text-[12px] font-semibold text-[#5c5b59] tabular-nums">
                {runState.operationCount.toLocaleString('en-US')} /{' '}
                {runState.limit.toLocaleString('en-US')} ops
              </span>
            </div>
            <p className="text-[13.5px] leading-[19px] text-[#101010]">
              {runState.message}
            </p>
            <p className="text-[12.5px] text-[#5c5b59]">
              This is an application limit, not a formal DPDA rejection.
            </p>
          </div>
        );

      case 'SOFTWARE_ERROR':
        return (
          <div
            key="SOFTWARE_ERROR"
            className="tx-verdict-enter space-y-1.5 text-[#101010]"
          >
            <span className="inline-block rounded-full bg-purple-100 px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.03em] text-purple-950 uppercase">
              SOFTWARE ERROR
            </span>
            <p className="text-[13.5px] leading-[19px] font-medium text-[#101010]">
              {runState.message}
            </p>
            {runState.detail ? (
              <p className="font-mono text-[12.5px] text-[#5c5b59]">
                {runState.detail}
              </p>
            ) : null}
            <p className="text-[12.5px] text-[#5c5b59]">
              This is an internal software error, not a formal DPDA rejection.
            </p>
          </div>
        );

      default: {
        const exhaustive: never = runState;
        return exhaustive;
      }
    }
  };

  const showInspectorActions =
    runState.status === 'VALIDATED' &&
    (onInspectDpda !== undefined || onOpenTrace !== undefined);

  return (
    <section
      aria-label="Validation result"
      className={
        embedded
          ? spacious
            ? 'flex min-h-0 flex-col gap-3 overflow-y-auto border-t border-black/[0.07] pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4'
            : 'shrink-0 border-t border-black/[0.07] pt-2.5'
          : 'tx-card space-y-2.5 p-4'
      }
    >
      <h2
        className={
          spacious
            ? 'text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[#101010]'
            : 'sr-only'
        }
      >
        Validation Result
      </h2>

      <div role="status" aria-live="polite">
        {renderVerdict()}
      </div>

      {currentFrame !== null
        ? renderSelectedFrame(currentFrame, onFocusLine, hideCompactDetails)
        : null}

      {showInspectorActions ? (
        <div
          className={`flex flex-wrap items-center gap-2 border-t border-black/[0.06] pt-3 ${
            spacious ? 'mt-auto' : ''
          }`}
        >
          {onInspectDpda !== undefined ? (
            <button
              type="button"
              onClick={onInspectDpda}
              className="tx-btn rounded-full border border-black/[0.12] bg-[#101010] px-3 py-1 text-[12.5px] font-semibold text-white hover:bg-[#292929]"
            >
              Inspect in DPDA
            </button>
          ) : null}
          {onOpenTrace !== undefined ? (
            <button
              type="button"
              onClick={onOpenTrace}
              className="tx-btn rounded-full border border-black/[0.1] bg-[#f4f4f2] px-3 py-1 text-[12.5px] font-semibold text-[#101010] hover:bg-[#e5e5e2]"
            >
              Open Trace
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

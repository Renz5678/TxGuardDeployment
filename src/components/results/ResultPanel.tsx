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

function renderSelectedFrame(
  frame: SimulationFrame,
  onFocusLine: (line: number) => void,
) {
  const maxFrameIndex = Math.max(0, frame.totalFrames - 1);
  const isSearchState =
    frame.state.kind === 'ROLLBACK_SEARCH' ||
    frame.state.kind === 'RELEASE_SEARCH';

  return (
    <div
      role="region"
      aria-label="Selected playback frame"
      className="tx-well border border-black/[0.06] p-2.5 text-xs text-[#101010]"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-semibold text-[#101010]">
          Selected playback frame: Frame {frame.frameIndex} of {maxFrameIndex}
        </span>
        <span className="text-[11px] font-medium text-[#5c5b59]">
          {frame.isInitial ? 'Initial configuration' : null}
          {!frame.isInitial && frame.isFinal ? 'Final recorded frame' : null}
          {!frame.isInitial && !frame.isFinal ? 'Intermediate frame' : null}
        </span>
      </div>

      <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">
        <div className="min-w-0">
          <dt className="text-[11px] font-medium text-[#5c5b59]">
            Frame state
          </dt>
          <dd className="truncate font-mono text-[#101010]">
            {formatAutomatonState(frame.state)}
            {isSearchState ? ' (intermediate ε-search state)' : ''}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] font-medium text-[#5c5b59]">
            Frame stack
          </dt>
          <dd className="truncate font-mono text-[#101010]">
            {formatStackSnapshot(frame.stack)}
          </dd>
        </div>
      </dl>

      {frame.event !== null && frame.activeLine !== null ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-black/[0.08] pt-1.5 text-[11px] text-[#5c5b59]">
          <span className="rounded-full bg-white px-2 py-0.5 font-mono font-semibold text-[#101010]">
            {frame.event.rule}
          </span>
          <span>
            {frame.event.consumedInput
              ? `Input: ${frame.event.input.raw.trim()}`
              : 'Epsilon (ε) move'}
          </span>
          <button
            type="button"
            onClick={() => onFocusLine(frame.activeLine)}
            className="tx-btn rounded-full border border-black/[0.08] bg-white px-2 py-0.5 font-semibold text-[#101010] hover:bg-[#e5e5e2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010]"
          >
            Line {frame.activeLine}
          </button>
        </div>
      ) : (
        <p className="mt-1.5 border-t border-black/[0.08] pt-1.5 text-[11px] text-[#5c5b59]">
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
}: ResultPanelProps & { readonly embedded?: boolean }) {
  const renderVerdict = () => {
    switch (runState.status) {
      case 'IDLE':
        return (
          <div
            key="IDLE"
            className="tx-verdict-enter tx-well border border-black/[0.06] p-2.5 text-[#101010]"
          >
            <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#5c5b59] uppercase">
              Not yet validated
            </span>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5c5b59]">
              Edit the sequence or load an example, then click Validate to run
              the DPDA validator.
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
                className="tx-verdict-enter rounded-[14px] border border-[#101010]/12 bg-[#daed6d]/25 p-2.5 text-[#101010]"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-block rounded-full bg-[#daed6d] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#101010] uppercase">
                    ACCEPTED · CLOSED
                  </span>
                  <span className="text-[11px] font-medium text-[#101010]">
                    {result.processedInputCount}{' '}
                    {result.processedInputCount === 1
                      ? 'operation'
                      : 'operations'}{' '}
                    · {result.events.length}{' '}
                    {result.events.length === 1 ? 'transition' : 'transitions'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed">
                  Sequence ended in accepting state{' '}
                  <span className="font-mono">q₀</span> with all transaction
                  scopes closed.
                </p>
                <p className="mt-1 text-[11px] font-medium text-[#5c5b59]">
                  Final stack:{' '}
                  <span className="font-mono text-[#101010]">
                    {formatStackSnapshot(result.finalStack)}
                  </span>
                </p>
              </div>
            );
          }

          const counts = countOpenScopes(result.finalStack);
          return (
            <div
              key="ACCEPTED-OPEN"
              className="tx-verdict-enter rounded-[14px] border border-amber-300/80 bg-amber-50/90 p-2.5 text-amber-950"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-block rounded-full bg-amber-200 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-amber-950 uppercase">
                  ACCEPTED · OPEN SCOPES
                </span>
                <span className="text-[11px] font-medium text-amber-900">
                  {result.processedInputCount}{' '}
                  {result.processedInputCount === 1
                    ? 'operation'
                    : 'operations'}{' '}
                  · {result.events.length}{' '}
                  {result.events.length === 1 ? 'transition' : 'transitions'}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed">
                Valid prefix accepted in <span className="font-mono">q₀</span>{' '}
                with {counts.transactions} open{' '}
                {counts.transactions === 1 ? 'transaction' : 'transactions'} and{' '}
                {counts.savepoints} open{' '}
                {counts.savepoints === 1 ? 'savepoint' : 'savepoints'}.
              </p>
              <p className="mt-1 text-[11px] font-medium text-amber-900">
                Final stack:{' '}
                <span className="font-mono">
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

        return (
          <div
            key="REJECTED"
            className="tx-verdict-enter rounded-[14px] border border-rose-300/80 bg-rose-50/90 p-2.5 text-rose-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <span className="inline-block rounded-full bg-rose-700 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
                  REJECTED
                </span>
                <span className="rounded-full bg-rose-200 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-950">
                  {result.rejection.rule}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onFocusLine(result.rejection.line)}
                className="tx-btn rounded-full border border-rose-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-rose-900 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                Line {result.rejection.line}
              </button>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed">
              {formatted.message}
            </p>
            <p className="mt-1 text-[11px] font-medium text-rose-900">
              Remaining stack:{' '}
              <span className="font-mono">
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
            className="tx-verdict-enter rounded-[14px] border border-amber-300/80 bg-amber-50/90 p-2.5 text-amber-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-block rounded-full bg-amber-700 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
                INPUT ERROR
              </span>
              <span className="text-[11px] font-medium text-amber-900">
                {runState.diagnostics.length}{' '}
                {runState.diagnostics.length === 1 ? 'error' : 'errors'}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed">
              Tokenizer failed; DPDA validation did not run on a partial
              program.
            </p>
            <ul className="mt-1.5 max-h-24 space-y-1 overflow-y-auto">
              {runState.diagnostics.map((diagnostic, index) => (
                <li
                  key={`${diagnostic.line}-${diagnostic.code}-${index}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-[10px] border border-amber-200 bg-white/90 p-2 text-[11px] text-amber-950"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p>{diagnostic.message}</p>
                    <code className="block truncate font-mono text-amber-800">
                      {diagnostic.raw}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFocusLine(diagnostic.line)}
                    className="tx-btn shrink-0 rounded-full border border-amber-300 bg-white px-2 py-0.5 font-semibold text-amber-900 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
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
            className="tx-verdict-enter rounded-[14px] border border-orange-300/80 bg-orange-50/90 p-2.5 text-orange-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-block rounded-full bg-orange-700 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
                APPLICATION LIMIT
              </span>
              <span className="font-mono text-[11px] font-semibold text-orange-900">
                {runState.operationCount.toLocaleString('en-US')} /{' '}
                {runState.limit.toLocaleString('en-US')} ops
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed">{runState.message}</p>
            <p className="mt-1 text-[11px] text-orange-900">
              This is an application limit, not a formal DPDA rejection.
            </p>
          </div>
        );

      case 'SOFTWARE_ERROR':
        return (
          <div
            key="SOFTWARE_ERROR"
            className="tx-verdict-enter rounded-[14px] border border-purple-300/80 bg-purple-50/90 p-2.5 text-purple-950"
          >
            <span className="inline-block rounded-full bg-purple-800 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
              SOFTWARE ERROR
            </span>
            <p className="mt-1.5 text-xs leading-relaxed font-medium">
              {runState.message}
            </p>
            {runState.detail ? (
              <p className="mt-1 font-mono text-[11px] text-purple-900">
                {runState.detail}
              </p>
            ) : null}
            <p className="mt-1 text-[11px] text-purple-900">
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

  return (
    <section
      aria-label="Validation result"
      className={embedded ? 'shrink-0 space-y-2' : 'tx-card space-y-2.5 p-4'}
    >
      <h2 className="sr-only">Validation Result</h2>

      <div role="status" aria-live="polite">
        {renderVerdict()}
      </div>

      {currentFrame !== null
        ? renderSelectedFrame(currentFrame, onFocusLine)
        : null}
    </section>
  );
}

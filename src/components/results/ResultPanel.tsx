/**
 * Validation verdict and selected playback frame panel.
 * Invariants: keeps overall DPDA verdicts, INPUT_ERROR, APPLICATION_LIMIT, and
 * SOFTWARE_ERROR distinct from the selected frame, and renders all text safely.
 */
import {
  formatDiagnostic,
  type AutomatonState,
  type RejectedValidationResult,
  type SavepointId,
  type StackSnapshot,
  type TransitionEvent,
} from '../../engine/index.ts';
import type { ResultPanelProps, SimulationFrame } from '../../stores/types.ts';

function formatAutomatonState(state: AutomatonState): string {
  switch (state.kind) {
    case 'NORMAL':
      return 'q₀';
    case 'ROLLBACK_SEARCH':
      return `qRB(${state.id})`;
    case 'RELEASE_SEARCH':
      return `qRL(${state.id})`;
    case 'REJECT':
      return 'qreject';
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}

function formatStackSnapshot(stack: StackSnapshot): string {
  const formatted = stack.map((symbol) => {
    switch (symbol.kind) {
      case 'BOTTOM':
        return 'Z₀';
      case 'BOUNDARY':
        return 'B';
      case 'SAVEPOINT':
        return `S(${symbol.id})`;
      default: {
        const exhaustive: never = symbol;
        return exhaustive;
      }
    }
  });

  return `[${formatted.join(', ')}]`;
}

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

function extractRejectionTargetId(
  result: RejectedValidationResult,
): SavepointId | undefined {
  const lastEvent: TransitionEvent | undefined =
    result.events[result.events.length - 1];
  if (lastEvent === undefined) {
    return undefined;
  }

  if (lastEvent.input !== null) {
    return 'id' in lastEvent.input ? lastEvent.input.id : undefined;
  }

  return lastEvent.beforeState.id;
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
      className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-slate-900">
          Selected playback frame: Frame {frame.frameIndex} of {maxFrameIndex}
        </span>
        <span className="text-xs font-medium text-slate-600">
          {frame.isInitial ? 'Initial configuration' : null}
          {!frame.isInitial && frame.isFinal ? 'Final recorded frame' : null}
          {!frame.isInitial && !frame.isFinal ? 'Intermediate frame' : null}
        </span>
      </div>

      <dl className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium text-slate-500">Frame state</dt>
          <dd className="font-mono text-slate-900">
            {formatAutomatonState(frame.state)}
            {isSearchState ? ' (intermediate ε-search state)' : ''}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Frame stack</dt>
          <dd className="font-mono text-slate-900">
            {formatStackSnapshot(frame.stack)}
          </dd>
        </div>
      </dl>

      {frame.event !== null && frame.activeLine !== null ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2 text-xs text-slate-700">
          <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono font-semibold text-slate-900">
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
            className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-500"
          >
            Line {frame.activeLine}
          </button>
        </div>
      ) : (
        <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-600">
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
}: ResultPanelProps) {
  const renderVerdict = () => {
    switch (runState.status) {
      case 'IDLE':
        return (
          <div className="rounded-md border border-slate-300 bg-slate-50 p-3 text-slate-800">
            <span className="inline-block rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold tracking-wide text-slate-800 uppercase">
              Not yet validated
            </span>
            <p className="mt-2 text-sm text-slate-700">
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
              <div className="rounded-md border border-emerald-300 bg-emerald-50 p-3 text-emerald-950">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-block rounded bg-emerald-700 px-2 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
                    ACCEPTED · CLOSED
                  </span>
                  <span className="text-xs font-medium text-emerald-900">
                    {result.processedInputCount}{' '}
                    {result.processedInputCount === 1
                      ? 'operation'
                      : 'operations'}{' '}
                    · {result.events.length}{' '}
                    {result.events.length === 1 ? 'transition' : 'transitions'}
                  </span>
                </div>
                <p className="mt-2 text-sm">
                  Sequence ended in accepting state{' '}
                  <span className="font-mono">q₀</span> with all transaction
                  scopes closed.
                </p>
                <p className="mt-1 text-xs font-medium text-emerald-900">
                  Final stack:{' '}
                  <span className="font-mono">
                    {formatStackSnapshot(result.finalStack)}
                  </span>
                </p>
              </div>
            );
          }

          const counts = countOpenScopes(result.finalStack);
          return (
            <div className="rounded-md border border-sky-300 bg-sky-50 p-3 text-sky-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-block rounded bg-sky-700 px-2 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
                  ACCEPTED · OPEN SCOPES
                </span>
                <span className="text-xs font-medium text-sky-900">
                  {result.processedInputCount}{' '}
                  {result.processedInputCount === 1
                    ? 'operation'
                    : 'operations'}{' '}
                  · {result.events.length}{' '}
                  {result.events.length === 1 ? 'transition' : 'transitions'}
                </span>
              </div>
              <p className="mt-2 text-sm">
                Valid prefix accepted in <span className="font-mono">q₀</span>{' '}
                with {counts.transactions} open{' '}
                {counts.transactions === 1 ? 'transaction' : 'transactions'} and{' '}
                {counts.savepoints} open{' '}
                {counts.savepoints === 1 ? 'savepoint' : 'savepoints'}.
              </p>
              <p className="mt-1 text-xs font-medium text-sky-900">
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
        const hadPartialSearchPops =
          (result.rejection.rule === 'R12' ||
            result.rejection.rule === 'R13') &&
          result.events.some(
            (event) =>
              event.triggeringLine === result.rejection.line &&
              (event.rule === 'R9' || event.rule === 'R11'),
          );

        return (
          <div className="rounded-md border border-rose-300 bg-rose-50 p-3 text-rose-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-block rounded bg-rose-700 px-2 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
                  REJECTED
                </span>
                <span className="rounded bg-rose-200 px-1.5 py-0.5 font-mono text-xs font-semibold text-rose-950">
                  {result.rejection.rule}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onFocusLine(result.rejection.line)}
                className="rounded border border-rose-300 bg-white px-2 py-0.5 text-xs font-semibold text-rose-900 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                Line {result.rejection.line}
              </button>
            </div>
            <p className="mt-2 text-sm">{formatted.message}</p>
            <p className="mt-1 text-xs font-medium text-rose-900">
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
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-block rounded bg-amber-700 px-2 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
                INPUT ERROR
              </span>
              <span className="text-xs font-medium text-amber-900">
                {runState.diagnostics.length}{' '}
                {runState.diagnostics.length === 1 ? 'error' : 'errors'}
              </span>
            </div>
            <p className="mt-2 text-sm">
              Tokenizer failed; DPDA validation did not run on a partial
              program.
            </p>
            <ul className="mt-2 space-y-1.5">
              {runState.diagnostics.map((diagnostic, index) => (
                <li
                  key={`${diagnostic.line}-${diagnostic.code}-${index}`}
                  className="flex flex-wrap items-start justify-between gap-2 rounded border border-amber-200 bg-white/80 p-2 text-xs text-amber-950"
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
                    className="shrink-0 rounded border border-amber-300 bg-white px-2 py-0.5 font-semibold text-amber-900 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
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
          <div className="rounded-md border border-orange-300 bg-orange-50 p-3 text-orange-950">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-block rounded bg-orange-700 px-2 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
                APPLICATION LIMIT
              </span>
              <span className="font-mono text-xs font-semibold text-orange-900">
                {runState.operationCount.toLocaleString('en-US')} /{' '}
                {runState.limit.toLocaleString('en-US')} ops
              </span>
            </div>
            <p className="mt-2 text-sm">{runState.message}</p>
            <p className="mt-1 text-xs text-orange-900">
              This is an application limit, not a formal DPDA rejection.
            </p>
          </div>
        );

      case 'SOFTWARE_ERROR':
        return (
          <div className="rounded-md border border-purple-300 bg-purple-50 p-3 text-purple-950">
            <span className="inline-block rounded bg-purple-800 px-2 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
              SOFTWARE ERROR
            </span>
            <p className="mt-2 text-sm font-medium">{runState.message}</p>
            {runState.detail ? (
              <p className="mt-1 font-mono text-xs text-purple-900">
                {runState.detail}
              </p>
            ) : null}
            <p className="mt-1 text-xs text-purple-900">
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
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-slate-900 uppercase">
          Validation Result
        </h2>
      </div>

      <div role="status" aria-live="polite">
        {renderVerdict()}
      </div>

      {currentFrame !== null
        ? renderSelectedFrame(currentFrame, onFocusLine)
        : null}
    </section>
  );
}

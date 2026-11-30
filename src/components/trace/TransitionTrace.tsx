/**
 * Selectable transition trace list for recorded input and forced epsilon moves.
 * Invariant: frame k > 0 corresponds to events[k - 1] (step === k); every
 * input and epsilon row remains keyboard/click selectable with readable text.
 */
import { useId } from 'react';
import type {
  AutomatonState,
  StackSnapshot,
  StackSymbol,
  TransitionEvent,
} from '../../engine/types.ts';
import type { TransitionTraceProps } from '../../stores/types.ts';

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

function formatStackSymbol(symbol: StackSymbol): string {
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
}

function formatStack(stack: StackSnapshot): string {
  return `[${stack.map(formatStackSymbol).join(', ')}]`;
}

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

function formatExplanation(event: TransitionEvent): string {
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
      return `Rejected: ${event.input?.raw ?? 'SAVE'} requires an active transaction above Z₀.`;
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
      return `Rejected via ε move at ${beforeTopLabel}: ${searchTargetLabel} was not found in the current scope; prior pops remain removed.`;
    case 'RELEASE_TARGET_NOT_IN_SCOPE':
      return `Rejected via ε move at ${beforeTopLabel}: ${searchTargetLabel} was not found in the current scope; prior pops remain removed.`;
    case 'REJECT_ABSORB_INPUT':
      return `Absorbed ${event.input?.raw ?? 'input'} in qreject without changing the stack.`;
    default: {
      const exhaustive: never = explanationCode;
      return exhaustive;
    }
  }
}

export function TransitionTrace({
  events,
  selectedFrameIndex,
  onSeekFrame,
}: TransitionTraceProps) {
  const headingId = useId();
  const inputCount = events.filter((event) => event.consumedInput).length;
  const epsilonCount = events.length - inputCount;

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg border border-slate-300 bg-white p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
        <h2 id={headingId} className="text-base font-semibold text-slate-900">
          Transition trace
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700">
          <span>
            Events: {events.length} ({inputCount} input, {epsilonCount} ε)
          </span>
          <span>
            {events.length === 0
              ? 'Frame 0 (initial)'
              : selectedFrameIndex <= 0
                ? 'Viewing Frame 0 (initial)'
                : `Selected: Step ${selectedFrameIndex} / ${events.length}`}
          </span>
        </div>
      </div>

      {events.length === 0 ? (
        <p className="mt-3 rounded bg-slate-50 px-3 py-2 text-sm text-slate-700">
          No transition events recorded. Frame 0 shows initial (q₀, [Z₀]).
        </p>
      ) : (
        <ol aria-label="Transition trace events" className="mt-3 space-y-2">
          {events.map((event, index) => {
            // Frame k > 0 corresponds to events[k - 1] (step === k).
            const frameIndex = index + 1;
            const isSelected = selectedFrameIndex === frameIndex;
            const isReject = event.afterState.kind === 'REJECT';
            const moveLabel = event.consumedInput ? 'Input' : 'ε move';
            const operationText = event.input
              ? event.input.raw
              : 'ε (no input)';
            const stateTransition = `${formatAutomatonState(event.beforeState)} → ${formatAutomatonState(event.afterState)}`;
            const stackDelta = formatStackDelta(event);
            const stackTransition = `${formatStack(event.beforeStack)} → ${formatStack(event.afterStack)}`;
            const explanation = formatExplanation(event);

            const rowToneClass = isSelected
              ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-600/30'
              : isReject
                ? 'border-rose-300 bg-rose-50/70 hover:bg-rose-50'
                : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100';

            return (
              <li key={event.step}>
                <button
                  type="button"
                  aria-current={isSelected ? 'step' : undefined}
                  onClick={() => {
                    onSeekFrame(frameIndex);
                  }}
                  className={`w-full rounded-md border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${rowToneClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        #{event.step}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                          event.consumedInput
                            ? 'bg-slate-200 text-slate-900'
                            : 'bg-amber-100 text-amber-950'
                        }`}
                      >
                        {moveLabel}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {operationText}
                      </span>
                      <span className="rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-900">
                        {event.rule}
                      </span>
                      {isReject ? (
                        <span className="rounded bg-rose-700 px-1.5 py-0.5 text-xs font-semibold text-white">
                          Reject
                        </span>
                      ) : null}
                      {isSelected ? (
                        <span className="rounded bg-blue-700 px-1.5 py-0.5 text-xs font-semibold text-white">
                          Selected
                        </span>
                      ) : null}
                    </div>

                    <span className="text-xs font-medium text-slate-700">
                      Line {event.triggeringLine}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-800">
                    <span className="font-mono">{stateTransition}</span>
                    <span className="font-semibold">{stackDelta}</span>
                    <span className="font-mono text-slate-700">
                      {stackTransition}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-slate-700">{explanation}</p>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

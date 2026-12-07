/**
 * Bottom-to-top DPDA stack panel (Z₀ left, rightmost item top).
 * Invariants: derives push/pop deltas strictly from trace snapshots, animates
 * inside gsap.context() with cleanup on rapid seek/unmount, and bypasses GSAP
 * under prefers-reduced-motion while preserving readable text feedback.
 */
import gsap from 'gsap';
import { useEffect, useId, useMemo, useRef } from 'react';
import type {
  RuleId,
  StackSymbol,
  TransitionEvent,
  TransitionExplanationCode,
} from '../../engine/types.ts';
import type { StackViewProps } from '../../stores/types.ts';
import { formatStackSnapshot, formatStackSymbol } from '../formatters.ts';

const STACK_DISPLAY_LIMIT = 40;
const STACK_DISPLAY_TAIL = 24;

type StackDelta =
  | { readonly kind: 'INITIAL' }
  | {
      readonly kind: 'PUSH';
      readonly symbol: StackSymbol;
      readonly rule: RuleId;
    }
  | {
      readonly kind: 'POP';
      readonly symbol: StackSymbol;
      readonly rule: RuleId;
    }
  | {
      readonly kind: 'RETAIN';
      readonly symbol: StackSymbol;
      readonly rule: RuleId;
    }
  | {
      readonly kind: 'REJECT_PRESERVED';
      readonly rule: RuleId;
      readonly code: TransitionExplanationCode;
    }
  | {
      readonly kind: 'UNCHANGED';
      readonly rule: RuleId;
    };

function describeStackSymbol(symbol: StackSymbol): string {
  switch (symbol.kind) {
    case 'BOTTOM':
      return 'Bottom marker Z₀';
    case 'BOUNDARY':
      return 'Transaction boundary B';
    case 'SAVEPOINT':
      return `Savepoint S(${symbol.id})`;
    default: {
      const exhaustive: never = symbol;
      return exhaustive;
    }
  }
}

function symbolStyleClass(symbol: StackSymbol): string {
  switch (symbol.kind) {
    case 'BOTTOM':
      return 'border-slate-400 bg-slate-100 text-slate-900';
    case 'BOUNDARY':
      return 'border-blue-400 bg-blue-50 text-blue-950';
    case 'SAVEPOINT':
      return 'border-emerald-400 bg-emerald-50 text-emerald-950';
    default: {
      const exhaustive: never = symbol;
      return exhaustive;
    }
  }
}

function deriveStackDelta(event: TransitionEvent | null): StackDelta {
  if (event === null) {
    return { kind: 'INITIAL' };
  }

  const { beforeStack, afterStack, rule, explanationCode } = event;
  if (afterStack.length > beforeStack.length) {
    const pushed = afterStack[afterStack.length - 1];
    if (pushed) {
      return { kind: 'PUSH', symbol: pushed, rule };
    }
  }

  if (afterStack.length < beforeStack.length) {
    const popped = beforeStack[beforeStack.length - 1];
    if (popped) {
      return { kind: 'POP', symbol: popped, rule };
    }
  }

  switch (explanationCode) {
    case 'ROLLBACK_RETAIN_TARGET': {
      const retained = afterStack[afterStack.length - 1];
      return retained
        ? { kind: 'RETAIN', symbol: retained, rule }
        : { kind: 'UNCHANGED', rule };
    }
    case 'NO_ACTIVE_TRANSACTION_FOR_SAVE':
    case 'OPEN_SAVEPOINT_BLOCKS_COMMIT':
    case 'NO_ACTIVE_TRANSACTION_FOR_COMMIT':
    case 'ROLLBACK_TARGET_NOT_IN_SCOPE':
    case 'RELEASE_TARGET_NOT_IN_SCOPE':
    case 'REJECT_ABSORB_INPUT':
      return { kind: 'REJECT_PRESERVED', rule, code: explanationCode };
    case 'PUSH_TRANSACTION_BOUNDARY':
    case 'PUSH_SAVEPOINT':
    case 'COMMIT_POP_BOUNDARY':
    case 'ENTER_ROLLBACK_SEARCH':
    case 'ENTER_RELEASE_SEARCH':
    case 'ROLLBACK_POP_NEWER_SAVEPOINT':
    case 'RELEASE_POP_TARGET':
    case 'RELEASE_POP_NEWER_SAVEPOINT':
      return { kind: 'UNCHANGED', rule };
    default: {
      const exhaustive: never = explanationCode;
      return exhaustive;
    }
  }
}

function formatFeedbackText(
  delta: StackDelta,
  topSymbol: StackSymbol | undefined,
  hadPriorSearchPops: boolean,
): string {
  const topLabel = topSymbol ? formatStackSymbol(topSymbol) : 'empty stack';
  switch (delta.kind) {
    case 'INITIAL':
      return topSymbol === undefined
        ? 'Stack is empty.'
        : 'Initial stack [Z₀]; no transition applied.';
    case 'PUSH':
      return `Pushed ${formatStackSymbol(delta.symbol)} onto the stack (${delta.rule}).`;
    case 'POP':
      return `Popped ${formatStackSymbol(delta.symbol)} from the stack (${delta.rule}).`;
    case 'RETAIN':
      return `Retained target ${formatStackSymbol(delta.symbol)} at the top (${delta.rule}).`;
    case 'REJECT_PRESERVED':
      if (
        delta.code === 'ROLLBACK_TARGET_NOT_IN_SCOPE' ||
        delta.code === 'RELEASE_TARGET_NOT_IN_SCOPE'
      ) {
        return hadPriorSearchPops
          ? `Rejected at ${topLabel} (${delta.rule}); partial pops remain removed.`
          : `Rejected at ${topLabel} (${delta.rule}); stack preserved.`;
      }
      return `Rejected (${delta.rule}); stack preserved at ${topLabel}.`;
    case 'UNCHANGED':
      return `Stack unchanged (${delta.rule}).`;
    default: {
      const exhaustive: never = delta;
      return exhaustive;
    }
  }
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function StackView({
  frameIndex,
  stack,
  event,
  hadPriorSearchPops = false,
}: StackViewProps) {
  const headingId = useId();
  const containerRef = useRef<HTMLElement | null>(null);
  const stackDelta = useMemo(() => deriveStackDelta(event), [event]);

  const topSymbol: StackSymbol | undefined = stack[stack.length - 1];
  const topLabel = topSymbol ? formatStackSymbol(topSymbol) : 'Empty';
  const stackSummary = formatStackSnapshot(stack);
  const feedbackText = formatFeedbackText(
    stackDelta,
    topSymbol,
    hadPriorSearchPops,
  );

  useEffect(() => {
    if (
      stackDelta.kind !== 'PUSH' &&
      stackDelta.kind !== 'POP' &&
      stackDelta.kind !== 'RETAIN' &&
      stackDelta.kind !== 'REJECT_PRESERVED'
    ) {
      return;
    }
    if (prefersReducedMotion()) {
      return;
    }
    const root = containerRef.current;
    if (!root) {
      return;
    }

    // Scope all GSAP tweens to this container so rapid seeks and unmount revert cleanly.
    const ctx = gsap.context(() => {
      switch (stackDelta.kind) {
        case 'PUSH': {
          const topElement = root.querySelector('[data-stack-top="true"]');
          if (topElement) {
            gsap.fromTo(
              topElement,
              { opacity: 0, y: -10, scale: 0.94 },
              {
                opacity: 1,
                y: 0,
                scale: 1,
                duration: 0.22,
                ease: 'power3.out',
              },
            );
          }
          break;
        }
        case 'POP': {
          const popBadge = root.querySelector('[data-stack-pop-badge="true"]');
          if (popBadge) {
            gsap.fromTo(
              popBadge,
              { opacity: 0, y: 6, scale: 0.95 },
              {
                opacity: 1,
                y: 0,
                scale: 1,
                duration: 0.22,
                ease: 'power3.out',
              },
            );
          }
          const nextTopElement = root.querySelector('[data-stack-top="true"]');
          if (nextTopElement) {
            gsap.fromTo(
              nextTopElement,
              { scale: 1.04 },
              { scale: 1, duration: 0.22, ease: 'power3.out' },
            );
          }
          break;
        }
        case 'RETAIN': {
          const topElement = root.querySelector('[data-stack-top="true"]');
          if (topElement) {
            gsap.fromTo(
              topElement,
              { scale: 1.035 },
              { scale: 1, duration: 0.2, ease: 'power2.out' },
            );
          }
          break;
        }
        case 'REJECT_PRESERVED': {
          const topElement = root.querySelector('[data-stack-top="true"]');
          if (topElement) {
            gsap.fromTo(
              topElement,
              { x: 0 },
              {
                keyframes: [
                  { x: -3, duration: 0.055, ease: 'power2.out' },
                  { x: 3, duration: 0.055, ease: 'power2.out' },
                  { x: -2, duration: 0.055, ease: 'power2.out' },
                  { x: 0, duration: 0.055, ease: 'power2.out' },
                ],
              },
            );
          }
          break;
        }
        default: {
          const exhaustive: never = stackDelta;
          return exhaustive;
        }
      }
    }, containerRef);

    return () => {
      ctx.revert();
    };
  }, [frameIndex, stackDelta]);

  const isBoundedDisplay = stack.length > STACK_DISPLAY_LIMIT;
  const tailOffset = isBoundedDisplay ? stack.length - STACK_DISPLAY_TAIL : 0;
  const hiddenSymbolCount = isBoundedDisplay ? tailOffset - 1 : 0;
  const displayedTail = isBoundedDisplay
    ? stack.slice(tailOffset).map((symbol, offset) => ({
        symbol,
        index: tailOffset + offset,
      }))
    : stack.map((symbol, index) => ({ symbol, index }));

  return (
    <section
      ref={containerRef}
      aria-labelledby={headingId}
      className="rounded-lg border border-slate-300 bg-white p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
        <h2 id={headingId} className="text-base font-semibold text-slate-900">
          Frame stack
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700">
          <span>Frame {frameIndex}</span>
          <span>Depth: {stack.length}</span>
          <span>Top: {topLabel}</span>
        </div>
      </div>

      <div className="mt-3">
        <ol
          aria-label="Stack symbols from bottom to top"
          className="flex flex-wrap items-end gap-2"
        >
          {isBoundedDisplay && stack[0] ? (
            <li
              key={`0-${formatStackSymbol(stack[0])}`}
              data-stack-index={0}
              aria-label={describeStackSymbol(stack[0])}
              className={`flex min-w-16 flex-col items-center rounded-md border-2 px-3 py-2 text-center transition-[border-color,background-color,box-shadow] duration-150 ${symbolStyleClass(stack[0])}`}
            >
              <span className="font-mono text-sm font-bold">
                {formatStackSymbol(stack[0])}
              </span>
              <div className="mt-1 flex items-center gap-1 text-[11px] font-medium">
                <span className="rounded bg-slate-200 px-1.5 py-0.5 text-slate-800">
                  Bottom
                </span>
              </div>
            </li>
          ) : null}

          {isBoundedDisplay ? (
            <li
              key="stack-omitted"
              aria-label={`${hiddenSymbolCount} middle stack symbols omitted`}
              className="flex min-w-16 flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-center text-xs font-medium text-slate-600"
            >
              <span>… {hiddenSymbolCount} more</span>
            </li>
          ) : null}

          {displayedTail.map(({ symbol, index }) => {
            const label = formatStackSymbol(symbol);
            const isBottom = index === 0;
            const isTop = index === stack.length - 1;
            const itemTitle = describeStackSymbol(symbol);

            return (
              <li
                key={`${index}-${label}`}
                data-stack-index={index}
                data-stack-top={isTop ? 'true' : undefined}
                aria-label={isTop ? `${itemTitle}, current top` : itemTitle}
                className={`flex min-w-16 flex-col items-center rounded-md border-2 px-3 py-2 text-center transition-[border-color,background-color,box-shadow] duration-150 ${symbolStyleClass(symbol)} ${
                  isTop ? 'ring-2 ring-blue-600 ring-offset-1' : ''
                }`}
              >
                <span className="font-mono text-sm font-bold">{label}</span>
                <div className="mt-1 flex items-center gap-1 text-[11px] font-medium">
                  {isBottom ? (
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-slate-800">
                      Bottom
                    </span>
                  ) : null}
                  {isTop ? (
                    <span className="rounded bg-blue-700 px-1.5 py-0.5 text-white">
                      Top
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 px-3 py-2 text-sm text-slate-800">
        <p data-testid="stack-feedback" className="font-medium">
          {feedbackText}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {stackDelta.kind === 'POP' ? (
            <span
              data-stack-pop-badge="true"
              className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-xs font-semibold text-amber-950"
            >
              Removed: {formatStackSymbol(stackDelta.symbol)}
            </span>
          ) : null}
          <span className="font-mono text-xs text-slate-700">
            Bottom → Top: {stackSummary}
          </span>
        </div>
      </div>
    </section>
  );
}

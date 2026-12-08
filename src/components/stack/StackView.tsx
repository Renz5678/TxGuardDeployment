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
import {
  formatStackSnapshot,
  formatStackSymbol,
  prefersReducedMotion,
} from '../formatters.ts';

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
      return 'border-black/[0.1] bg-[#f4f4f2] text-[#101010]';
    case 'BOUNDARY':
      return 'border-black/[0.16] bg-white text-[#101010]';
    case 'SAVEPOINT':
      return 'border-[#101010]/15 bg-[#f4f4f2] text-[#101010]';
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

function formatShortStackAction(delta: StackDelta): string | null {
  switch (delta.kind) {
    case 'INITIAL':
    case 'POP':
      return null;
    case 'PUSH':
      return `Push ${formatStackSymbol(delta.symbol)}`;
    case 'RETAIN':
      return `Retained ${formatStackSymbol(delta.symbol)}`;
    case 'REJECT_PRESERVED':
      return 'Preserved';
    case 'UNCHANGED':
      return 'Unchanged';
    default: {
      const exhaustive: never = delta;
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

export function StackView({
  frameIndex,
  stack,
  event,
  hadPriorSearchPops = false,
  embedded = false,
}: StackViewProps & { readonly embedded?: boolean }) {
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
              { opacity: 0, x: 12, scale: 0.94, force3D: true },
              {
                opacity: 1,
                x: 0,
                scale: 1,
                duration: 0.24,
                ease: 'power3.out',
                force3D: true,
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
              { opacity: 0, x: 8, scale: 0.95, force3D: true },
              {
                opacity: 1,
                x: 0,
                scale: 1,
                duration: 0.22,
                ease: 'power3.out',
                force3D: true,
              },
            );
          }
          const nextTopElement = root.querySelector('[data-stack-top="true"]');
          if (nextTopElement) {
            gsap.fromTo(
              nextTopElement,
              { scale: 1.04, force3D: true },
              {
                scale: 1,
                duration: 0.22,
                ease: 'power3.out',
                force3D: true,
              },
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
    }, root);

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

  const stackPillsList = (
    <ol
      aria-label="Stack symbols from bottom to top"
      className="flex flex-wrap items-center gap-1.5"
    >
      {isBoundedDisplay && stack[0] ? (
        <li
          key={`0-${formatStackSymbol(stack[0])}`}
          data-stack-index={0}
          aria-label={describeStackSymbol(stack[0])}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] transition-[border-color,background-color,box-shadow] duration-150 ${symbolStyleClass(stack[0])}`}
        >
          <span className="font-mono font-semibold">
            {formatStackSymbol(stack[0])}
          </span>
          <span className="rounded-full bg-black/[0.08] px-1.5 py-0.5 text-[11px] font-semibold text-[#101010]">
            Bottom
          </span>
        </li>
      ) : null}

      {isBoundedDisplay ? (
        <li
          key="stack-omitted"
          aria-label={`${hiddenSymbolCount} middle stack symbols omitted`}
          className="inline-flex items-center rounded-full border border-dashed border-black/[0.16] bg-[#f4f4f2] px-2.5 py-0.5 text-[13px] font-medium text-[#5c5b59]"
        >
          <span>… {hiddenSymbolCount} more</span>
        </li>
      ) : null}

      {displayedTail.map(({ symbol, index }) => {
        const label = formatStackSymbol(symbol);
        const isBottom = index === 0;
        const isTop = index === stack.length - 1;
        const itemTitle = describeStackSymbol(symbol);
        const isRejectedTop = isTop && stackDelta.kind === 'REJECT_PRESERVED';
        const topToneClass = isTop
          ? isRejectedTop
            ? '!border-[#be123c] !bg-rose-100 !text-rose-950 ring-2 ring-rose-600/20 ring-offset-1'
            : '!border-[#101010] !bg-[#daed6d] !text-[#101010] ring-2 ring-[#101010]/15 ring-offset-1'
          : '';

        return (
          <li
            key={`${index}-${label}`}
            data-stack-index={index}
            data-stack-top={isTop ? 'true' : undefined}
            aria-label={isTop ? `${itemTitle}, current top` : itemTitle}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] transition-[border-color,background-color,box-shadow] duration-150 ${symbolStyleClass(symbol)} ${topToneClass}`}
          >
            <span className="font-mono font-semibold">{label}</span>
            {isBottom ? (
              <span className="rounded-full bg-black/[0.08] px-1.5 py-0.5 text-[11px] font-semibold text-[#101010]">
                Bottom
              </span>
            ) : null}
            {isTop ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold text-white ${
                  isRejectedTop ? 'bg-rose-700' : 'bg-[#101010]'
                }`}
              >
                Top
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );

  if (embedded) {
    const shortAction = formatShortStackAction(stackDelta);

    return (
      <section
        ref={containerRef}
        aria-labelledby={headingId}
        className="shrink-0"
      >
        <h2 id={headingId} className="sr-only">
          Frame stack
        </h2>
        <p data-testid="stack-feedback" className="sr-only">
          {feedbackText}
        </p>
        <span className="sr-only">Bottom → Top: {stackSummary}</span>

        <div className="tx-well flex flex-wrap items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-xs text-[#101010]">
          <div className="flex flex-wrap items-center gap-2">
            <span
              aria-hidden="true"
              className="text-[12.5px] font-semibold tracking-[0.02em] text-[#5c5b59]"
            >
              Stack
            </span>
            {stackPillsList}
            {stackDelta.kind === 'POP' ? (
              <span
                data-stack-pop-badge="true"
                className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 font-mono text-[12.5px] font-semibold text-amber-950"
              >
                Removed: {formatStackSymbol(stackDelta.symbol)}
              </span>
            ) : null}
          </div>
          <div
            aria-hidden="true"
            className="flex flex-wrap items-center gap-2 text-[12.5px] font-medium text-[#5c5b59] tabular-nums"
          >
            {shortAction !== null ? (
              <>
                <span>{shortAction}</span>
                <span className="text-[#9c9b97]">·</span>
              </>
            ) : null}
            <span>Depth {stack.length}</span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={containerRef}
      aria-labelledby={headingId}
      className="tx-card p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/[0.08] pb-2">
        <h2
          id={headingId}
          className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[#101010]"
        >
          Frame stack
        </h2>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#5c5b59]">
          <span>Frame {frameIndex}</span>
          <span>Depth: {stack.length}</span>
          <span>Top: {topLabel}</span>
        </div>
      </div>

      <div className="mt-2.5">{stackPillsList}</div>

      <div className="tx-well mt-2.5 flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs text-[#101010]">
        <p data-testid="stack-feedback" className="font-medium">
          {feedbackText}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {stackDelta.kind === 'POP' ? (
            <span
              data-stack-pop-badge="true"
              className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-amber-950"
            >
              Removed: {formatStackSymbol(stackDelta.symbol)}
            </span>
          ) : null}
          <span className="font-mono text-xs text-[#5c5b59]">
            Bottom → Top: {stackSummary}
          </span>
        </div>
      </div>
    </section>
  );
}

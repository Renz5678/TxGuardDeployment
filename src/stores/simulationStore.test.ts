import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_OPERATIONS_LIMIT } from '../engine/config.ts';
import { tokenize } from '../engine/tokenizer.ts';
import type {
  Operation,
  ParseOutcome,
  RejectedValidationResult,
  StackSnapshot,
  TransitionEvent,
  ValidateFn,
  ValidationResult,
} from '../engine/types.ts';
import {
  createSimulationStore,
  selectSimulationFrame,
} from './simulationStore.ts';
import type { ExampleSequence } from './types.ts';

const Z0: StackSnapshot = [{ kind: 'BOTTOM' }];
const Z0_B: StackSnapshot = [{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }];
const Z0_B_SA: StackSnapshot = [
  { kind: 'BOTTOM' },
  { kind: 'BOUNDARY' },
  { kind: 'SAVEPOINT', id: 'a' },
];
const Z0_B_SA_SB: StackSnapshot = [
  { kind: 'BOTTOM' },
  { kind: 'BOUNDARY' },
  { kind: 'SAVEPOINT', id: 'a' },
  { kind: 'SAVEPOINT', id: 'b' },
];

function makeSampleEvents(): readonly TransitionEvent[] {
  const beginOp: Operation = {
    kind: 'BEGIN',
    line: 1,
    index: 0,
    raw: 'BEGIN',
  };
  const rollbackOp: Operation = {
    kind: 'ROLLBACK',
    id: 'a',
    line: 4,
    index: 3,
    raw: 'ROLLBACK(a)',
  };
  const releaseOp: Operation = {
    kind: 'RELEASE',
    id: 'a',
    line: 5,
    index: 4,
    raw: 'RELEASE(a)',
  };

  return [
    {
      step: 1,
      rule: 'R1',
      input: beginOp,
      consumedInput: true,
      triggeringLine: 1,
      beforeState: { kind: 'NORMAL' },
      afterState: { kind: 'NORMAL' },
      beforeStack: Z0,
      afterStack: Z0_B,
      explanationCode: 'PUSH_TRANSACTION_BOUNDARY',
    },
    {
      step: 2,
      rule: 'R6',
      input: rollbackOp,
      consumedInput: true,
      triggeringLine: 4,
      beforeState: { kind: 'NORMAL' },
      afterState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
      beforeStack: Z0_B_SA_SB,
      afterStack: Z0_B_SA_SB,
      explanationCode: 'ENTER_ROLLBACK_SEARCH',
    },
    {
      step: 3,
      rule: 'R9',
      input: null,
      consumedInput: false,
      triggeringLine: 4,
      beforeState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
      afterState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
      beforeStack: Z0_B_SA_SB,
      afterStack: Z0_B_SA,
      explanationCode: 'ROLLBACK_POP_NEWER_SAVEPOINT',
    },
    {
      step: 4,
      rule: 'R8',
      input: null,
      consumedInput: false,
      triggeringLine: 4,
      beforeState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
      afterState: { kind: 'NORMAL' },
      beforeStack: Z0_B_SA,
      afterStack: Z0_B_SA,
      explanationCode: 'ROLLBACK_RETAIN_TARGET',
    },
    {
      step: 5,
      rule: 'R7',
      input: releaseOp,
      consumedInput: true,
      triggeringLine: 5,
      beforeState: { kind: 'NORMAL' },
      afterState: { kind: 'RELEASE_SEARCH', id: 'a' },
      beforeStack: Z0_B_SA,
      afterStack: Z0_B_SA,
      explanationCode: 'ENTER_RELEASE_SEARCH',
    },
    {
      step: 6,
      rule: 'R10',
      input: null,
      consumedInput: false,
      triggeringLine: 5,
      beforeState: { kind: 'RELEASE_SEARCH', id: 'a' },
      afterState: { kind: 'NORMAL' },
      beforeStack: Z0_B_SA,
      afterStack: Z0_B,
      explanationCode: 'RELEASE_POP_TARGET',
    },
  ];
}

function makeOperations(count: number): readonly Operation[] {
  return Array.from({ length: count }, (_, index) => ({
    kind: 'BEGIN' as const,
    line: index + 1,
    index,
    raw: 'BEGIN',
  }));
}

function makeAcceptedResult(
  events: readonly TransitionEvent[],
): ValidationResult {
  const lastEvent = events[events.length - 1];
  const finalStack = lastEvent ? lastEvent.afterStack : Z0;
  return {
    status: 'ACCEPTED',
    closure: finalStack.length === 1 ? 'CLOSED' : 'OPEN_SCOPES',
    finalState: { kind: 'NORMAL' },
    finalStack,
    processedInputCount: events.filter((event) => event.consumedInput).length,
    events,
    rejection: null,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('simulationStore', () => {
  it('starts IDLE with null frame and handles empty validated input as Frame 0 only', () => {
    const useStore = createSimulationStore({
      tokenize: () => ({ ok: true, operations: [] }),
      validate: () => makeAcceptedResult([]),
    });

    expect(useStore.getState().runState).toEqual({ status: 'IDLE' });
    expect(
      selectSimulationFrame(
        useStore.getState().runState,
        useStore.getState().selectedFrameIndex,
      ),
    ).toBeNull();

    useStore.getState().validateSource();

    const state = useStore.getState();
    expect(state.runState.status).toBe('VALIDATED');
    expect(state.selectedFrameIndex).toBe(0);

    const frame = selectSimulationFrame(
      state.runState,
      state.selectedFrameIndex,
    );
    expect(frame).toEqual({
      frameIndex: 0,
      totalFrames: 1,
      state: { kind: 'NORMAL' },
      stack: Z0,
      event: null,
      activeLine: null,
      isInitial: true,
      isFinal: true,
    });
  });

  it('steps through N+1 frames, bounds seek, and groups nextStatement by triggeringLine', () => {
    const events = makeSampleEvents();
    const useStore = createSimulationStore({
      tokenize: () => ({ ok: true, operations: makeOperations(3) }),
      validate: () => makeAcceptedResult(events),
    });

    useStore.getState().validateSource();
    expect(useStore.getState().selectedFrameIndex).toBe(0);

    // Frame 0 -> end of first statement (line 1, frame 1).
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(1);

    // Frame 1 (end of line 1) -> end of next statement (line 4, R8 at frame 4).
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(4);

    // Seek inside line 4 epsilon search (frame 2, R6) -> nextStatement jumps to end of line 4 (frame 4).
    useStore.getState().onSeekFrame(2);
    expect(useStore.getState().selectedFrameIndex).toBe(2);
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(4);

    // Frame 4 (end of line 4) -> end of line 5 (R10 at frame 6).
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(6);

    // At final frame, nextStatement and nextTransition stay at final frame.
    useStore.getState().onNextStatement();
    useStore.getState().onNextTransition();
    expect(useStore.getState().selectedFrameIndex).toBe(6);

    // Previous steps back one frame; seek clamps negative and out-of-range indices.
    useStore.getState().onPrevious();
    expect(useStore.getState().selectedFrameIndex).toBe(5);

    useStore.getState().onSeekFrame(-10);
    expect(useStore.getState().selectedFrameIndex).toBe(0);

    useStore.getState().onSeekFrame(999);
    expect(useStore.getState().selectedFrameIndex).toBe(6);

    const finalFrame = selectSimulationFrame(useStore.getState().runState, 6);
    expect(finalFrame).toEqual({
      frameIndex: 6,
      totalFrames: 7,
      state: { kind: 'NORMAL' },
      stack: Z0_B,
      event: events[5],
      activeLine: 5,
      isInitial: false,
      isFinal: true,
    });

    useStore.getState().onReset();
    expect(useStore.getState().selectedFrameIndex).toBe(0);
  });

  it('enforces the 1,000-operation APPLICATION LIMIT boundary (999, 1,000 pass; 1,001 stops before validate)', () => {
    const validateSpy = vi.fn(() => makeAcceptedResult([]));
    let opCount = 999;
    const useStore = createSimulationStore({
      tokenize: () => ({ ok: true, operations: makeOperations(opCount) }),
      validate: validateSpy,
    });

    opCount = 999;
    useStore.getState().validateSource();
    expect(useStore.getState().runState.status).toBe('VALIDATED');
    expect(validateSpy).toHaveBeenCalledTimes(1);

    opCount = 1000;
    useStore.getState().validateSource();
    expect(useStore.getState().runState.status).toBe('VALIDATED');
    expect(validateSpy).toHaveBeenCalledTimes(2);

    opCount = 1001;
    useStore.getState().validateSource();
    expect(validateSpy).toHaveBeenCalledTimes(2);
    expect(useStore.getState().runState).toEqual({
      status: 'APPLICATION_LIMIT',
      operationCount: 1001,
      limit: MAX_OPERATIONS_LIMIT,
      message:
        'Input has 1,001 operations, exceeding the 1,000-operation application limit (not a formal DPDA rejection).',
    });
  });

  it('reports INPUT_ERROR and SOFTWARE_ERROR separately from formal validation', () => {
    const parseError: ParseOutcome = {
      ok: false,
      diagnostics: [
        {
          line: 2,
          raw: 'SAVE(z)',
          code: 'UNSUPPORTED_SAVEPOINT_ID',
          message: 'Unsupported savepoint ID.',
        },
      ],
    };
    const validateSpy = vi.fn(() => makeAcceptedResult([]));

    const inputErrStore = createSimulationStore({
      tokenize: () => parseError,
      validate: validateSpy,
    });
    inputErrStore.getState().validateSource();
    expect(validateSpy).not.toHaveBeenCalled();
    expect(inputErrStore.getState().runState).toEqual({
      status: 'INPUT_ERROR',
      diagnostics: parseError.diagnostics,
    });

    const crashStore = createSimulationStore({
      tokenize: () => ({ ok: true, operations: makeOperations(1) }),
      validate: () => {
        throw new Error('Unexpected invariant failure');
      },
    });
    crashStore.getState().validateSource();
    expect(crashStore.getState().runState).toEqual({
      status: 'SOFTWARE_ERROR',
      message: 'Internal validation error.',
      detail: 'Unexpected invariant failure',
    });
  });

  it('manages one playback timer cleanly across play, pause, edit, example load, re-run, and completion', () => {
    vi.useFakeTimers();
    const events = makeSampleEvents();
    const useStore = createSimulationStore(
      {
        tokenize: () => ({ ok: true, operations: makeOperations(3) }),
        validate: () => makeAcceptedResult(events),
      },
      { playbackIntervalMs: 100 },
    );

    useStore.getState().validateSource();
    useStore.getState().onTogglePlay();
    expect(useStore.getState().isPlaying).toBe(true);

    vi.advanceTimersByTime(200);
    expect(useStore.getState().selectedFrameIndex).toBe(2);

    // Editing during playback stops timer and clears stale run immediately.
    useStore.getState().setSource('BEGIN');
    expect(useStore.getState().isPlaying).toBe(false);
    expect(useStore.getState().runState).toEqual({ status: 'IDLE' });
    expect(useStore.getState().selectedFrameIndex).toBe(0);
    vi.advanceTimersByTime(500);
    expect(useStore.getState().selectedFrameIndex).toBe(0);

    // Loading an example during playback stops timer and sets example metadata.
    const example: ExampleSequence = {
      id: 'G08',
      title: 'Rollback and release',
      category: 'ACCEPTED_CLOSED',
      description: 'Valid closed example.',
      source: 'BEGIN\nCOMMIT',
      expectedSummary: 'ACCEPTED / CLOSED',
    };
    useStore.getState().validateSource();
    useStore.getState().onTogglePlay();
    vi.advanceTimersByTime(100);
    expect(useStore.getState().selectedFrameIndex).toBe(1);

    useStore.getState().loadExample(example);
    expect(useStore.getState().isPlaying).toBe(false);
    expect(useStore.getState().source).toBe(example.source);
    expect(useStore.getState().selectedExampleId).toBe('G08');
    expect(useStore.getState().runState).toEqual({ status: 'IDLE' });

    // Playing to completion stops timer automatically at final frame.
    useStore.getState().validateSource();
    useStore.getState().onTogglePlay();
    vi.advanceTimersByTime(1000);
    expect(useStore.getState().selectedFrameIndex).toBe(6);
    expect(useStore.getState().isPlaying).toBe(false);

    // Toggling play at final frame does not start a timer.
    useStore.getState().onTogglePlay();
    expect(useStore.getState().isPlaying).toBe(false);

    // Starting a new run during playback cancels the old timer.
    useStore.getState().onReset();
    useStore.getState().onTogglePlay();
    vi.advanceTimersByTime(100);
    expect(useStore.getState().selectedFrameIndex).toBe(1);
    useStore.getState().validateSource();
    expect(useStore.getState().isPlaying).toBe(false);
    expect(useStore.getState().selectedFrameIndex).toBe(0);
    vi.advanceTimersByTime(500);
    expect(useStore.getState().selectedFrameIndex).toBe(0);

    // Explicit pause, second onTogglePlay() pause, and unmount stopPlaybackTimer() clean up cleanly.
    useStore.getState().onTogglePlay();
    expect(useStore.getState().isPlaying).toBe(true);
    useStore.getState().onTogglePlay();
    expect(useStore.getState().isPlaying).toBe(false);
    vi.advanceTimersByTime(500);
    expect(useStore.getState().selectedFrameIndex).toBe(0);

    // Seeking or stepping manually while playing stops the active timer immediately.
    useStore.getState().onTogglePlay();
    vi.advanceTimersByTime(100);
    expect(useStore.getState().selectedFrameIndex).toBe(1);
    useStore.getState().onSeekFrame(6);
    expect(useStore.getState().selectedFrameIndex).toBe(6);
    expect(useStore.getState().isPlaying).toBe(false);
    vi.advanceTimersByTime(500);
    expect(useStore.getState().selectedFrameIndex).toBe(6);

    useStore.getState().onReset();
    useStore.getState().onTogglePlay();
    vi.advanceTimersByTime(100);
    useStore.getState().onPrevious();
    expect(useStore.getState().isPlaying).toBe(false);
    expect(useStore.getState().selectedFrameIndex).toBe(0);
    vi.advanceTimersByTime(500);
    expect(useStore.getState().selectedFrameIndex).toBe(0);

    // Unmount cleanup via stopPlaybackTimer while actively playing.
    useStore.getState().onTogglePlay();
    expect(useStore.getState().isPlaying).toBe(true);
    useStore.getState().stopPlaybackTimer();
    expect(useStore.getState().isPlaying).toBe(false);
    vi.advanceTimersByTime(500);
    expect(useStore.getState().selectedFrameIndex).toBe(0);
  });

  it('safely ignores navigation when not VALIDATED, handles empty nextStatement, clamps NaN/Infinity, and captures non-Error throws', () => {
    const emptyStore = createSimulationStore({
      tokenize: () => ({ ok: true, operations: [] }),
      validate: () => makeAcceptedResult([]),
    });

    // All playback/navigation actions are no-ops before validation.
    emptyStore.getState().onPrevious();
    emptyStore.getState().onNextTransition();
    emptyStore.getState().onNextStatement();
    emptyStore.getState().onSeekFrame(3);
    emptyStore.getState().onTogglePlay();
    expect(emptyStore.getState().selectedFrameIndex).toBe(0);
    expect(emptyStore.getState().isPlaying).toBe(false);

    // Validated empty run: onNextStatement stays at Frame 0.
    emptyStore.getState().validateSource();
    emptyStore.getState().onNextStatement();
    expect(emptyStore.getState().selectedFrameIndex).toBe(0);

    // NaN / +/-Infinity clamping in onSeekFrame and selectSimulationFrame.
    const events = makeSampleEvents();
    const runStore = createSimulationStore({
      tokenize: () => ({ ok: true, operations: makeOperations(3) }),
      validate: () => makeAcceptedResult(events),
    });
    runStore.getState().validateSource();
    runStore.getState().onSeekFrame(NaN);
    expect(runStore.getState().selectedFrameIndex).toBe(0);
    expect(
      selectSimulationFrame(runStore.getState().runState, NaN)?.frameIndex,
    ).toBe(0);
    runStore.getState().onSeekFrame(Infinity);
    expect(runStore.getState().selectedFrameIndex).toBe(6);
    runStore.getState().onSeekFrame(-Infinity);
    expect(runStore.getState().selectedFrameIndex).toBe(0);

    // Non-Error exception captured as SOFTWARE_ERROR detail.
    const nonErrorCrashStore = createSimulationStore({
      tokenize: () => ({ ok: true, operations: makeOperations(1) }),
      validate: () => {
        throw 'unexpected string failure';
      },
    });
    nonErrorCrashStore.getState().validateSource();
    expect(nonErrorCrashStore.getState().runState).toEqual({
      status: 'SOFTWARE_ERROR',
      message: 'Internal validation error.',
      detail: 'unexpected string failure',
    });
  });

  it('increments focusRequest nonce on repeated requests for the same line', () => {
    const useStore = createSimulationStore({
      tokenize: () => ({ ok: true, operations: [] }),
      validate: () => makeAcceptedResult([]),
    });

    useStore.getState().requestFocusLine(4);
    const first = useStore.getState().focusRequest;
    useStore.getState().requestFocusLine(4);
    const second = useStore.getState().focusRequest;

    expect(first).toEqual({ line: 4, nonce: 1 });
    expect(second).toEqual({ line: 4, nonce: 2 });
    expect(Object.is(first, second)).toBe(false);
  });

  it('works with real tokenize and navigates a REJECTED search trace without restoring popped savepoints', () => {
    const g12Source = 'BEGIN\nSAVE(a)\nBEGIN\nSAVE(b)\nROLLBACK(a)';
    const outerAndInnerBoundary: StackSnapshot = [
      { kind: 'BOTTOM' },
      { kind: 'BOUNDARY' },
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'BOUNDARY' },
    ];
    const withInnerSavepoint: StackSnapshot = [
      ...outerAndInnerBoundary,
      { kind: 'SAVEPOINT', id: 'b' },
    ];
    const rollbackOp: Operation = {
      kind: 'ROLLBACK',
      id: 'a',
      line: 5,
      index: 4,
      raw: 'ROLLBACK(a)',
    };
    const rejectedResult: RejectedValidationResult = {
      status: 'REJECTED',
      closure: null,
      finalState: { kind: 'REJECT' },
      finalStack: outerAndInnerBoundary,
      processedInputCount: 5,
      events: [
        {
          step: 1,
          rule: 'R6',
          input: rollbackOp,
          consumedInput: true,
          triggeringLine: 5,
          beforeState: { kind: 'NORMAL' },
          afterState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
          beforeStack: withInnerSavepoint,
          afterStack: withInnerSavepoint,
          explanationCode: 'ENTER_ROLLBACK_SEARCH',
        },
        {
          step: 2,
          rule: 'R9',
          input: null,
          consumedInput: false,
          triggeringLine: 5,
          beforeState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
          afterState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
          beforeStack: withInnerSavepoint,
          afterStack: outerAndInnerBoundary,
          explanationCode: 'ROLLBACK_POP_NEWER_SAVEPOINT',
        },
        {
          step: 3,
          rule: 'R12',
          input: null,
          consumedInput: false,
          triggeringLine: 5,
          beforeState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
          afterState: { kind: 'REJECT' },
          beforeStack: outerAndInnerBoundary,
          afterStack: outerAndInnerBoundary,
          explanationCode: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
        },
      ],
      rejection: {
        rule: 'R12',
        line: 5,
        code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
      },
    };
    const validateSpy = vi.fn<ValidateFn>(() => rejectedResult);
    const useStore = createSimulationStore({ tokenize, validate: validateSpy });

    useStore.getState().setSource(g12Source);
    useStore.getState().validateSource();
    expect(validateSpy).toHaveBeenCalledTimes(1);
    expect(validateSpy.mock.calls[0]?.[0]).toHaveLength(5);

    // Next statement jumps across R6 -> R9 -> R12 to the terminal rejection frame.
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(3);
    expect(
      selectSimulationFrame(useStore.getState().runState, 3)?.stack,
    ).toEqual(outerAndInnerBoundary);

    // Stepping back inspects earlier snapshots without restoring the rejected finalStack.
    useStore.getState().onPrevious();
    useStore.getState().onPrevious();
    expect(useStore.getState().selectedFrameIndex).toBe(1);
    expect(
      selectSimulationFrame(useStore.getState().runState, 1)?.stack,
    ).toEqual(withInnerSavepoint);
    const runState = useStore.getState().runState;
    expect(runState.status).toBe('VALIDATED');
    if (runState.status === 'VALIDATED') {
      expect(runState.result.finalStack).toEqual(outerAndInnerBoundary);
    }

    // Next statement from inside line 5 search jumps back to R12.
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(3);

    // Reset returns to Frame 0 while keeping editor source and REJECTED verdict.
    useStore.getState().onReset();
    expect(useStore.getState().selectedFrameIndex).toBe(0);
    expect(useStore.getState().source).toBe(g12Source);
    expect(useStore.getState().runState.status).toBe('VALIDATED');

    // Real tokenize enforces INPUT_ERROR and APPLICATION_LIMIT before validate().
    useStore.getState().setSource('BEGIN\nSAVE(z)');
    useStore.getState().validateSource();
    expect(useStore.getState().runState.status).toBe('INPUT_ERROR');
    expect(validateSpy).toHaveBeenCalledTimes(1);

    useStore
      .getState()
      .setSource(Array.from({ length: 1001 }, () => 'BEGIN').join('\n'));
    useStore.getState().validateSource();
    expect(useStore.getState().runState.status).toBe('APPLICATION_LIMIT');
    expect(validateSpy).toHaveBeenCalledTimes(1);
  });
});

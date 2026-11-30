import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_OPERATIONS_LIMIT } from '../engine/index.ts';
import type {
  Operation,
  ParseOutcome,
  StackSnapshot,
  TransitionEvent,
  ValidationResult,
} from '../engine/index.ts';
import { GOLDEN_FIXTURE_BY_ID } from '../test/fixtures/golden.ts';
import {
  createSimulationStore,
  selectSimulationFrame,
  useSimulationStore,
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
  useSimulationStore.getState().setSource('');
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

  it('navigates real T05 G08 accepted trace with epsilon grouping and timer playback', () => {
    vi.useFakeTimers();
    const g08 = GOLDEN_FIXTURE_BY_ID.G08;
    const useStore = createSimulationStore(undefined, {
      playbackIntervalMs: 50,
    });

    useStore.getState().setSource(g08.source);
    useStore.getState().validateSource();

    const runState = useStore.getState().runState;
    expect(runState.status).toBe('VALIDATED');
    if (runState.status !== 'VALIDATED') return;

    expect(runState.result.status).toBe('ACCEPTED');
    expect(runState.result.closure).toBe('CLOSED');
    expect(runState.result.events).toHaveLength(9);
    expect(useStore.getState().selectedFrameIndex).toBe(0);

    // Step statement-by-statement: lines 1, 2, 3, then line 4 (R6 -> R9 -> R8).
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(1);
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(2);
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(3);
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(6);

    const afterRollback = selectSimulationFrame(runState, 6);
    expect(afterRollback?.event?.rule).toBe('R8');
    expect(afterRollback?.state).toEqual({ kind: 'NORMAL' });
    expect(afterRollback?.stack).toEqual(Z0_B_SA);
    // Repeated selector calls return the same frozen reference (React 19 / Zustand v5 safe).
    expect(Object.is(afterRollback, selectSimulationFrame(runState, 6))).toBe(
      true,
    );
    expect(
      Object.is(
        selectSimulationFrame(runState, 0),
        selectSimulationFrame(runState, 0),
      ),
    ).toBe(true);
    expect(Object.isFrozen(afterRollback)).toBe(true);

    // Seeking mid-search (Frame 4, after R6) and calling nextStatement finishes line 4.
    useStore.getState().onSeekFrame(4);
    expect(selectSimulationFrame(runState, 4)?.state).toEqual({
      kind: 'ROLLBACK_SEARCH',
      id: 'a',
    });
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(6);

    // Line 5 (RELEASE(a): R7 -> R10) lands on Frame 8; line 6 (COMMIT: R3) lands on Frame 9.
    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(8);
    expect(selectSimulationFrame(runState, 8)?.stack).toEqual(Z0_B);

    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(9);
    expect(selectSimulationFrame(runState, 9)?.stack).toEqual(
      g08.expectedFinalStack,
    );
    expect(selectSimulationFrame(runState, 9)?.isFinal).toBe(true);

    // Reset and play through the real G08 trace via deterministic timer.
    useStore.getState().onReset();
    useStore.getState().onTogglePlay();
    vi.advanceTimersByTime(500);
    expect(useStore.getState().selectedFrameIndex).toBe(9);
    expect(useStore.getState().isPlaying).toBe(false);
  });

  it('navigates real T05 G12 rejected trace without restoring partially popped savepoints', () => {
    const g12 = GOLDEN_FIXTURE_BY_ID.G12;
    const useStore = createSimulationStore();

    useStore.getState().setSource(g12.source);
    useStore.getState().validateSource();

    const runState = useStore.getState().runState;
    expect(runState.status).toBe('VALIDATED');
    if (runState.status !== 'VALIDATED') return;

    expect(runState.result.status).toBe('REJECTED');
    expect(runState.result.rejection).toEqual(g12.expectedRejection);
    expect(runState.result.finalStack).toEqual(g12.expectedFinalStack);
    expect(runState.result.events).toHaveLength(7);

    // Frame 5 (R6 on line 5) still shows S(b) before R9 pops it; nextStatement jumps to R12 (Frame 7).
    useStore.getState().onSeekFrame(5);
    const beforePopFrame = selectSimulationFrame(runState, 5);
    expect(beforePopFrame?.event?.rule).toBe('R6');
    expect(beforePopFrame?.stack).toEqual([
      { kind: 'BOTTOM' },
      { kind: 'BOUNDARY' },
      { kind: 'SAVEPOINT', id: 'a' },
      { kind: 'BOUNDARY' },
      { kind: 'SAVEPOINT', id: 'b' },
    ]);

    useStore.getState().onNextStatement();
    expect(useStore.getState().selectedFrameIndex).toBe(7);
    const rejectedFrame = selectSimulationFrame(runState, 7);
    expect(rejectedFrame?.event?.rule).toBe('R12');
    expect(rejectedFrame?.state).toEqual({ kind: 'REJECT' });
    expect(rejectedFrame?.stack).toEqual(g12.expectedFinalStack);

    // Stepping back inspects earlier frames without mutating finalStack.
    useStore.getState().onPrevious();
    useStore.getState().onPrevious();
    expect(useStore.getState().selectedFrameIndex).toBe(5);
    expect(runState.result.finalStack).toEqual(g12.expectedFinalStack);

    // Reset returns to Frame 0 while keeping editor source and REJECTED verdict.
    useStore.getState().onReset();
    expect(useStore.getState().selectedFrameIndex).toBe(0);
    expect(useStore.getState().source).toBe(g12.source);
    expect(useStore.getState().runState.status).toBe('VALIDATED');
  });

  it('runs real T05 engine on empty/open runs, INPUT_ERROR, 999/1,000/1,001 cap, and default useSimulationStore', () => {
    const useStore = createSimulationStore();

    // G01 empty source -> Frame 0 only.
    useStore.getState().setSource(GOLDEN_FIXTURE_BY_ID.G01.source);
    useStore.getState().validateSource();
    const emptyState = useStore.getState().runState;
    expect(emptyState.status).toBe('VALIDATED');
    expect(selectSimulationFrame(emptyState, 0)).toEqual({
      frameIndex: 0,
      totalFrames: 1,
      state: { kind: 'NORMAL' },
      stack: Z0,
      event: null,
      activeLine: null,
      isInitial: true,
      isFinal: true,
    });

    // G15 open scopes -> ACCEPTED / OPEN_SCOPES.
    const g15 = GOLDEN_FIXTURE_BY_ID.G15;
    useStore.getState().setSource(g15.source);
    useStore.getState().validateSource();
    const openState = useStore.getState().runState;
    expect(openState.status).toBe('VALIDATED');
    if (openState.status === 'VALIDATED') {
      expect(openState.result.status).toBe('ACCEPTED');
      expect(openState.result.closure).toBe(g15.expectedClosure);
      expect(openState.result.finalStack).toEqual(g15.expectedFinalStack);
    }

    // Real tokenize reports INPUT_ERROR before validate().
    useStore.getState().setSource('BEGIN\nSAVE(z)');
    useStore.getState().validateSource();
    expect(useStore.getState().runState.status).toBe('INPUT_ERROR');

    // Real 999, 1,000, and 1,001 operation boundary check (D08).
    useStore
      .getState()
      .setSource(Array.from({ length: 999 }, () => 'BEGIN').join('\n'));
    useStore.getState().validateSource();
    expect(useStore.getState().runState.status).toBe('VALIDATED');

    useStore
      .getState()
      .setSource(Array.from({ length: 1000 }, () => 'BEGIN').join('\n'));
    useStore.getState().validateSource();
    const atLimit = useStore.getState().runState;
    expect(atLimit.status).toBe('VALIDATED');
    if (atLimit.status === 'VALIDATED') {
      expect(atLimit.result.events).toHaveLength(1000);
    }

    useStore
      .getState()
      .setSource(Array.from({ length: 1001 }, () => 'BEGIN').join('\n'));
    useStore.getState().validateSource();
    expect(useStore.getState().runState.status).toBe('APPLICATION_LIMIT');

    // Default exported singleton runs real T05 engine (afterEach resets it).
    useSimulationStore.getState().setSource('BEGIN\nCOMMIT');
    useSimulationStore.getState().validateSource();
    const singletonState = useSimulationStore.getState().runState;
    expect(singletonState.status).toBe('VALIDATED');
    if (singletonState.status === 'VALIDATED') {
      expect(singletonState.result.status).toBe('ACCEPTED');
      expect(singletonState.result.closure).toBe('CLOSED');
    }
  });

  it('clears the playback timer on pause even when paused synchronously from a subscriber', () => {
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

    // Pause during active playback clears the interval timer completely.
    useStore.getState().onTogglePlay();
    expect(useStore.getState().isPlaying).toBe(true);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(100);
    expect(useStore.getState().selectedFrameIndex).toBe(1);

    useStore.getState().pause();
    expect(useStore.getState().isPlaying).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(500);
    expect(useStore.getState().selectedFrameIndex).toBe(1);

    // Synchronous pause() inside a subscriber reacting to isPlaying: true leaves zero timers.
    useStore.getState().onReset();
    const unsubscribe = useStore.subscribe((state, prev) => {
      if (state.isPlaying && !prev.isPlaying) {
        useStore.getState().pause();
      }
    });

    useStore.getState().onTogglePlay();
    expect(useStore.getState().isPlaying).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(500);
    expect(useStore.getState().selectedFrameIndex).toBe(0);
    unsubscribe();
  });

  it('clears stale run state before revalidation and ignores superseded results on re-entrant edits', () => {
    const events = makeSampleEvents();
    const observedDuringTokenize: Array<{
      status: string;
      frameIndex: number;
      hasFocusRequest: boolean;
      isPlaying: boolean;
    }> = [];
    const observedDuringValidate: Array<{
      status: string;
      frameIndex: number;
      hasFocusRequest: boolean;
      isPlaying: boolean;
    }> = [];
    let shouldEditDuringValidate = false;

    const useStore = createSimulationStore({
      tokenize: () => {
        const snapshot = useStore.getState();
        observedDuringTokenize.push({
          status: snapshot.runState.status,
          frameIndex: snapshot.selectedFrameIndex,
          hasFocusRequest: snapshot.focusRequest !== null,
          isPlaying: snapshot.isPlaying,
        });
        return { ok: true, operations: makeOperations(3) };
      },
      validate: () => {
        const snapshot = useStore.getState();
        observedDuringValidate.push({
          status: snapshot.runState.status,
          frameIndex: snapshot.selectedFrameIndex,
          hasFocusRequest: snapshot.focusRequest !== null,
          isPlaying: snapshot.isPlaying,
        });
        if (shouldEditDuringValidate) {
          useStore.getState().setSource('EDITED_MID_RUN');
        }
        return makeAcceptedResult(events);
      },
    });

    useStore.getState().validateSource();
    expect(useStore.getState().runState.status).toBe('VALIDATED');
    useStore.getState().onSeekFrame(2);
    useStore.getState().requestFocusLine(2);
    useStore.getState().onTogglePlay();
    expect(useStore.getState().isPlaying).toBe(true);

    // Second validateSource() must clear stale runState, frame, focusRequest, and isPlaying first.
    useStore.getState().validateSource();
    expect(observedDuringTokenize[1]).toEqual({
      status: 'IDLE',
      frameIndex: 0,
      hasFocusRequest: false,
      isPlaying: false,
    });
    expect(observedDuringValidate[1]).toEqual({
      status: 'IDLE',
      frameIndex: 0,
      hasFocusRequest: false,
      isPlaying: false,
    });
    expect(useStore.getState().runState.status).toBe('VALIDATED');

    // A re-entrant edit during validateSource() supersedes the in-flight validation verdict.
    shouldEditDuringValidate = true;
    useStore.getState().validateSource();
    expect(useStore.getState().source).toBe('EDITED_MID_RUN');
    expect(useStore.getState().runState).toEqual({ status: 'IDLE' });
  });
});

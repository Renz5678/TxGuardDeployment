/**
 * Zustand simulation controller for TxGuard Studio.
 * Invariants: enforces MAX_OPERATIONS_LIMIT (D08) before validate(), clears
 * stale runs on edit/load, and owns at most one active playback interval timer.
 */
import { create } from 'zustand';
import {
  BOTTOM_SYMBOL,
  MAX_OPERATIONS_LIMIT,
  tokenize,
  validate,
} from '../engine/index.ts';
import type {
  NormalState,
  StackSnapshot,
  TokenizeFn,
  TransitionEvent,
  ValidateFn,
} from '../engine/index.ts';
import type {
  ExampleSequence,
  RunState,
  SimulationFrame,
  SimulationStore,
} from './types.ts';

export type SimulationStoreDeps = {
  readonly tokenize: TokenizeFn;
  readonly validate: ValidateFn;
};

export type SimulationStoreOptions = {
  readonly playbackIntervalMs?: number;
};

const DEFAULT_PLAYBACK_INTERVAL_MS = 650;
const DEFAULT_DEPS: SimulationStoreDeps = Object.freeze({
  tokenize,
  validate,
});
const INITIAL_STATE: NormalState = Object.freeze({ kind: 'NORMAL' });
const INITIAL_STACK: StackSnapshot = Object.freeze([BOTTOM_SYMBOL]);
const IDLE_RUN_STATE: RunState = Object.freeze({ status: 'IDLE' });
// Cache derived frames per runState so React 19 / Zustand v5 selectors stay reference-stable.
const FRAME_CACHE = new WeakMap<RunState, Map<number, SimulationFrame>>();

function clampFrameIndex(frameIndex: number, maxFrame: number): number {
  if (!Number.isFinite(frameIndex)) {
    return frameIndex === Infinity ? maxFrame : 0;
  }
  return Math.max(0, Math.min(maxFrame, Math.trunc(frameIndex)));
}

function findNextStatementFrameIndex(
  events: readonly TransitionEvent[],
  currentFrameIndex: number,
): number {
  const maxFrame = events.length;
  if (maxFrame === 0 || currentFrameIndex >= maxFrame) {
    return maxFrame;
  }

  // Group consecutive transitions by their initiating physical source line (§7.2).
  let index = currentFrameIndex;
  const targetEvent = events[index];
  if (!targetEvent) {
    return maxFrame;
  }

  const targetLine = targetEvent.triggeringLine;
  while (
    index + 1 < maxFrame &&
    events[index + 1]?.triggeringLine === targetLine
  ) {
    index += 1;
  }

  return index + 1;
}

export function selectSimulationFrame(
  runState: RunState,
  selectedFrameIndex: number,
): SimulationFrame | null {
  if (runState.status !== 'VALIDATED') {
    return null;
  }

  const { events } = runState.result;
  const totalFrames = events.length + 1;
  const frameIndex = clampFrameIndex(selectedFrameIndex, events.length);

  let framesByIndex = FRAME_CACHE.get(runState);
  if (!framesByIndex) {
    framesByIndex = new Map<number, SimulationFrame>();
    FRAME_CACHE.set(runState, framesByIndex);
  }
  const cached = framesByIndex.get(frameIndex);
  if (cached) {
    return cached;
  }

  let frame: SimulationFrame;
  if (frameIndex === 0) {
    frame = Object.freeze({
      frameIndex: 0,
      totalFrames,
      state: INITIAL_STATE,
      stack: INITIAL_STACK,
      event: null,
      activeLine: null,
      isInitial: true,
      isFinal: events.length === 0,
    });
  } else {
    const event = events[frameIndex - 1];
    if (!event) {
      return null;
    }
    frame = Object.freeze({
      frameIndex,
      totalFrames,
      state: event.afterState,
      stack: event.afterStack,
      event,
      activeLine: event.triggeringLine,
      isInitial: false,
      isFinal: frameIndex === events.length,
    });
  }

  framesByIndex.set(frameIndex, frame);
  return frame;
}

export function createSimulationStore(
  deps: SimulationStoreDeps = DEFAULT_DEPS,
  options?: SimulationStoreOptions,
) {
  const playbackIntervalMs =
    options?.playbackIntervalMs ?? DEFAULT_PLAYBACK_INTERVAL_MS;
  let timerId: ReturnType<typeof globalThis.setInterval> | null = null;
  let focusNonce = 0;
  let runVersion = 0;

  const clearActiveTimer = (): void => {
    if (timerId !== null) {
      globalThis.clearInterval(timerId);
      timerId = null;
    }
  };

  return create<SimulationStore>((set, get) => ({
    source: '',
    selectedExampleId: null,
    exampleLoadNonce: 0,
    runState: IDLE_RUN_STATE,
    selectedFrameIndex: 0,
    focusRequest: null,
    isPlaying: false,
    playbackIntervalMs,

    stopPlaybackTimer: () => {
      clearActiveTimer();
      if (get().isPlaying) {
        set({ isPlaying: false });
      }
    },

    pause: () => {
      get().stopPlaybackTimer();
    },

    setSource: (nextSource: string) => {
      clearActiveTimer();
      runVersion += 1;
      set({
        source: nextSource,
        selectedExampleId: null,
        runState: IDLE_RUN_STATE,
        selectedFrameIndex: 0,
        focusRequest: null,
        isPlaying: false,
      });
    },

    loadExample: (example: ExampleSequence) => {
      clearActiveTimer();
      runVersion += 1;
      set({
        source: example.source,
        selectedExampleId: example.id,
        exampleLoadNonce: get().exampleLoadNonce + 1,
        runState: IDLE_RUN_STATE,
        selectedFrameIndex: 0,
        focusRequest: null,
        isPlaying: false,
      });
    },

    validateSource: () => {
      clearActiveTimer();
      runVersion += 1;
      const currentRunVersion = runVersion;
      const { source, runState, selectedFrameIndex, focusRequest, isPlaying } =
        get();

      if (
        runState.status !== 'IDLE' ||
        selectedFrameIndex !== 0 ||
        focusRequest !== null ||
        isPlaying
      ) {
        // Clear any previous run immediately so revalidation never displays stale results.
        set({
          runState: IDLE_RUN_STATE,
          selectedFrameIndex: 0,
          focusRequest: null,
          isPlaying: false,
        });
        if (runVersion !== currentRunVersion) {
          return;
        }
      }

      try {
        const parsed = deps.tokenize(source);
        if (runVersion !== currentRunVersion) {
          return;
        }
        if (!parsed.ok) {
          set({
            runState: {
              status: 'INPUT_ERROR',
              diagnostics: parsed.diagnostics,
            },
            selectedFrameIndex: 0,
            focusRequest: null,
            isPlaying: false,
          });
          return;
        }

        if (parsed.operations.length > MAX_OPERATIONS_LIMIT) {
          set({
            runState: {
              status: 'APPLICATION_LIMIT',
              operationCount: parsed.operations.length,
              limit: MAX_OPERATIONS_LIMIT,
              message: `Input has ${parsed.operations.length.toLocaleString('en-US')} operations, exceeding the ${MAX_OPERATIONS_LIMIT.toLocaleString('en-US')}-operation application limit (not a formal DPDA rejection).`,
            },
            selectedFrameIndex: 0,
            focusRequest: null,
            isPlaying: false,
          });
          return;
        }

        const result = deps.validate(parsed.operations);
        if (runVersion !== currentRunVersion) {
          return;
        }
        set({
          runState: { status: 'VALIDATED', result },
          selectedFrameIndex: 0,
          focusRequest: null,
          isPlaying: false,
        });
      } catch (error) {
        if (runVersion !== currentRunVersion) {
          return;
        }
        const detail = error instanceof Error ? error.message : String(error);
        set({
          runState: {
            status: 'SOFTWARE_ERROR',
            message: 'Internal validation error.',
            detail,
          },
          selectedFrameIndex: 0,
          focusRequest: null,
          isPlaying: false,
        });
      }
    },

    onPrevious: () => {
      const { runState, selectedFrameIndex } = get();
      clearActiveTimer();
      if (runState.status !== 'VALIDATED') {
        return;
      }
      set({
        selectedFrameIndex: Math.max(0, selectedFrameIndex - 1),
        isPlaying: false,
      });
    },

    onNextTransition: () => {
      const { runState, selectedFrameIndex } = get();
      clearActiveTimer();
      if (runState.status !== 'VALIDATED') {
        return;
      }
      const maxFrame = runState.result.events.length;
      set({
        selectedFrameIndex: Math.min(maxFrame, selectedFrameIndex + 1),
        isPlaying: false,
      });
    },

    onNextStatement: () => {
      const { runState, selectedFrameIndex } = get();
      clearActiveTimer();
      if (runState.status !== 'VALIDATED') {
        return;
      }
      const nextIndex = findNextStatementFrameIndex(
        runState.result.events,
        selectedFrameIndex,
      );
      set({ selectedFrameIndex: nextIndex, isPlaying: false });
    },

    onReset: () => {
      clearActiveTimer();
      set({ selectedFrameIndex: 0, isPlaying: false });
    },

    onSeekFrame: (frameIndex: number) => {
      const { runState } = get();
      clearActiveTimer();
      if (runState.status !== 'VALIDATED') {
        return;
      }
      set({
        selectedFrameIndex: clampFrameIndex(
          frameIndex,
          runState.result.events.length,
        ),
        isPlaying: false,
      });
    },

    onTogglePlay: () => {
      const { isPlaying, runState, selectedFrameIndex } = get();
      if (isPlaying) {
        get().pause();
        return;
      }

      clearActiveTimer();
      if (
        runState.status !== 'VALIDATED' ||
        selectedFrameIndex >= runState.result.events.length
      ) {
        return;
      }

      // Register timerId before notifying subscribers so synchronous pause() clears it cleanly.
      const activeTimer = globalThis.setInterval(() => {
        const current = get();
        if (
          timerId !== activeTimer ||
          !current.isPlaying ||
          current.runState.status !== 'VALIDATED'
        ) {
          globalThis.clearInterval(activeTimer);
          if (timerId === activeTimer) {
            timerId = null;
          }
          if (current.isPlaying) {
            set({ isPlaying: false });
          }
          return;
        }

        const maxFrame = current.runState.result.events.length;
        const nextFrame = current.selectedFrameIndex + 1;
        if (nextFrame >= maxFrame) {
          clearActiveTimer();
          set({ selectedFrameIndex: maxFrame, isPlaying: false });
          return;
        }

        set({ selectedFrameIndex: nextFrame });
      }, playbackIntervalMs);

      timerId = activeTimer;
      set({ isPlaying: true });
    },

    requestFocusLine: (line: number) => {
      focusNonce += 1;
      set({ focusRequest: { line, nonce: focusNonce } });
    },
  }));
}

export const useSimulationStore = createSimulationStore();

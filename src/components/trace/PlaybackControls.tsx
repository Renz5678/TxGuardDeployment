/**
 * Accessible playback controls for stepping, seeking, and playing recorded DPDA frames.
 * Uses plain HTML controls styled with Tailwind CSS (D02, no shadcn/ui).
 */
import type { PlaybackControlsProps } from '../../stores/types.ts';

const BUTTON_BASE_CLASS =
  'tx-btn rounded-full border px-2.5 py-1 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-35';

const BUTTON_CLASS = `${BUTTON_BASE_CLASS} border-white/15 bg-white/12 text-white hover:bg-white/22`;

const PLAY_BUTTON_IDLE_CLASS =
  'tx-btn rounded-full bg-white px-3.5 py-1 text-[13px] font-semibold text-[#101010] hover:bg-[#e5e5e2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-35';

const PAUSE_ACTIVE_CLASS =
  'tx-btn rounded-full bg-[#daed6d] px-3.5 py-1 text-[13px] font-semibold text-[#101010] hover:bg-[#cde25d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-35';

export function PlaybackControls({
  frame,
  isPlaying,
  canStepBackward,
  canStepForward,
  onPrevious,
  onNextTransition,
  onNextStatement,
  onReset,
  onTogglePlay,
  onSeekFrame,
}: PlaybackControlsProps) {
  const maxFrameIndex = frame ? Math.max(0, frame.totalFrames - 1) : 0;
  const currentFrameIndex = frame ? frame.frameIndex : 0;
  const canReset = frame !== null && frame.frameIndex > 0;
  const canTogglePlay = frame !== null && (isPlaying || canStepForward);
  const canSeek = frame !== null && frame.totalFrames > 1;

  return (
    <div
      role="group"
      aria-label="Playback controls"
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          aria-live={isPlaying ? 'off' : 'polite'}
          className="font-mono text-[20px] leading-6 font-semibold tracking-[-0.02em] text-white tabular-nums"
        >
          {frame
            ? `Frame ${currentFrameIndex} / ${maxFrameIndex}`
            : 'No active run'}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={!canReset}
            onClick={onReset}
          >
            Reset
          </button>

          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={!canStepBackward}
            onClick={onPrevious}
          >
            Previous
          </button>

          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={!canStepForward}
            onClick={onNextTransition}
          >
            Next transition
          </button>

          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={!canStepForward}
            onClick={onNextStatement}
          >
            Next statement
          </button>

          <button
            type="button"
            className={isPlaying ? PAUSE_ACTIVE_CLASS : PLAY_BUTTON_IDLE_CLASS}
            disabled={!canTogglePlay}
            onClick={onTogglePlay}
          >
            {isPlaying ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>

      <input
        type="range"
        aria-label="Seek frame"
        min={0}
        max={maxFrameIndex}
        value={currentFrameIndex}
        disabled={!canSeek}
        onChange={(event) => {
          onSeekFrame(Number(event.target.value));
        }}
        className="w-full accent-[#daed6d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-35"
      />
    </div>
  );
}

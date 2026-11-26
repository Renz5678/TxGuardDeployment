/**
 * Accessible playback controls for stepping, seeking, and playing recorded DPDA frames.
 * Uses plain HTML controls styled with Tailwind CSS (D02, no shadcn/ui).
 */
import type { PlaybackControlsProps } from '../../stores/types.ts';

const BUTTON_CLASS =
  'rounded border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50';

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
      className="flex flex-wrap items-center gap-2"
    >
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
        className={BUTTON_CLASS}
        aria-pressed={isPlaying}
        disabled={!canTogglePlay}
        onClick={onTogglePlay}
      >
        {isPlaying ? 'Pause' : 'Play'}
      </button>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <span aria-live="polite">
          {frame
            ? `Frame ${currentFrameIndex} / ${maxFrameIndex}`
            : 'No active run'}
        </span>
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
          className="w-28 accent-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
        />
      </label>
    </div>
  );
}

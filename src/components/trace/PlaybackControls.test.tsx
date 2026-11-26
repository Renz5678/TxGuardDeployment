import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type {
  PlaybackControlsProps,
  SimulationFrame,
} from '../../stores/types.ts';
import { PlaybackControls } from './PlaybackControls.tsx';

function makeCallbacks() {
  return {
    onPrevious: vi.fn(),
    onNextTransition: vi.fn(),
    onNextStatement: vi.fn(),
    onReset: vi.fn(),
    onTogglePlay: vi.fn(),
    onSeekFrame: vi.fn(),
  };
}

function makeInitialFrame(totalFrames: number): SimulationFrame {
  return {
    frameIndex: 0,
    totalFrames,
    state: { kind: 'NORMAL' },
    stack: [{ kind: 'BOTTOM' }],
    event: null,
    activeLine: null,
    isInitial: true,
    isFinal: totalFrames === 1,
  };
}

function makeTransitionFrame(
  frameIndex: number,
  totalFrames: number,
): SimulationFrame {
  return {
    frameIndex,
    totalFrames,
    state: { kind: 'ROLLBACK_SEARCH', id: 'a' },
    stack: [{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }],
    event: {
      step: frameIndex,
      rule: 'R6',
      input: {
        kind: 'ROLLBACK',
        id: 'a',
        line: 4,
        index: 3,
        raw: 'ROLLBACK(a)',
      },
      consumedInput: true,
      triggeringLine: 4,
      beforeState: { kind: 'NORMAL' },
      afterState: { kind: 'ROLLBACK_SEARCH', id: 'a' },
      beforeStack: [{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }],
      afterStack: [{ kind: 'BOTTOM' }, { kind: 'BOUNDARY' }],
      explanationCode: 'ENTER_ROLLBACK_SEARCH',
    },
    activeLine: 4,
    isInitial: false,
    isFinal: frameIndex === totalFrames - 1,
  };
}

function renderControls(overrides: Partial<PlaybackControlsProps> = {}) {
  const callbacks = makeCallbacks();
  const props: PlaybackControlsProps = {
    frame: null,
    isPlaying: false,
    canStepBackward: false,
    canStepForward: false,
    ...callbacks,
    ...overrides,
  };
  render(<PlaybackControls {...props} />);
  return callbacks;
}

describe('PlaybackControls', () => {
  it('disables all controls and shows idle status when no run is active', () => {
    renderControls({ frame: null });

    expect(
      screen.getByRole('group', { name: 'Playback controls' }),
    ).toBeInTheDocument();
    expect(screen.getByText('No active run')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Next transition' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Next statement' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
    expect(screen.getByRole('slider', { name: 'Seek frame' })).toBeDisabled();
  });

  it('invokes forward, play, and seek callbacks from Frame 0', async () => {
    const user = userEvent.setup();
    const callbacks = renderControls({
      frame: makeInitialFrame(7),
      canStepBackward: false,
      canStepForward: true,
    });

    expect(screen.getByText('Frame 0 / 6')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(screen.getByRole('button', { name: 'Reset' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Next transition' }));
    await user.click(screen.getByRole('button', { name: 'Next statement' }));
    await user.click(screen.getByRole('button', { name: 'Play' }));
    fireEvent.change(screen.getByRole('slider', { name: 'Seek frame' }), {
      target: { value: '3' },
    });

    expect(callbacks.onNextTransition).toHaveBeenCalledTimes(1);
    expect(callbacks.onNextStatement).toHaveBeenCalledTimes(1);
    expect(callbacks.onTogglePlay).toHaveBeenCalledTimes(1);
    expect(callbacks.onSeekFrame).toHaveBeenCalledWith(3);
  });

  it('shows Pause with aria-pressed when playing and wires Previous and Reset', async () => {
    const user = userEvent.setup();
    const callbacks = renderControls({
      frame: makeTransitionFrame(2, 7),
      isPlaying: true,
      canStepBackward: true,
      canStepForward: true,
    });

    expect(screen.getByText('Frame 2 / 6')).toHaveAttribute('aria-live', 'off');
    const pauseButton = screen.getByRole('button', { name: 'Pause' });
    expect(pauseButton).toHaveAttribute('aria-pressed', 'true');
    expect(pauseButton).toBeEnabled();

    await user.click(pauseButton);
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    await user.click(screen.getByRole('button', { name: 'Reset' }));

    expect(callbacks.onTogglePlay).toHaveBeenCalledTimes(1);
    expect(callbacks.onPrevious).toHaveBeenCalledTimes(1);
    expect(callbacks.onReset).toHaveBeenCalledTimes(1);
  });

  it('disables forward and Play buttons at the final frame and for empty-input Frame 0', () => {
    renderControls({
      frame: makeTransitionFrame(6, 7),
      isPlaying: false,
      canStepBackward: true,
      canStepForward: false,
    });

    expect(screen.getByRole('button', { name: 'Reset' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Next transition' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Next statement' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  });

  it('disables slider and buttons for single-frame empty-input runs', () => {
    renderControls({
      frame: makeInitialFrame(1),
      isPlaying: false,
      canStepBackward: false,
      canStepForward: false,
    });

    expect(screen.getByText('Frame 0 / 0')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Seek frame' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
  });
});

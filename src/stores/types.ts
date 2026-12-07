import type {
  AutomatonState,
  NormalState,
  ParseDiagnostic,
  RejectionInfo,
  RuleId,
  SavepointId,
  StackSnapshot,
  TransitionEvent,
  ValidationResult,
} from '../engine/types.ts';

/** Frame 0 represents initial (q₀, [Z₀]) before any transition fires (event is null). */
export type InitialSimulationFrame = {
  readonly frameIndex: 0;
  readonly totalFrames: number;
  readonly state: NormalState;
  readonly stack: StackSnapshot;
  readonly event: null;
  readonly activeLine: null;
  readonly isInitial: true;
  readonly isFinal: boolean;
};

/** Frame k > 0 represents configuration after events[k - 1] (step === k). */
export type TransitionSimulationFrame = {
  readonly frameIndex: number;
  readonly totalFrames: number;
  readonly state: AutomatonState;
  readonly stack: StackSnapshot;
  readonly event: TransitionEvent;
  readonly activeLine: number;
  readonly isInitial: false;
  readonly isFinal: boolean;
};

export type SimulationFrame =
  InitialSimulationFrame | TransitionSimulationFrame;

export type RunState =
  | { readonly status: 'IDLE' }
  | { readonly status: 'VALIDATED'; readonly result: ValidationResult }
  | {
      readonly status: 'INPUT_ERROR';
      readonly diagnostics: readonly [ParseDiagnostic, ...ParseDiagnostic[]];
    }
  | {
      readonly status: 'APPLICATION_LIMIT';
      readonly operationCount: number;
      readonly limit: number;
      readonly message: string;
    }
  | {
      readonly status: 'SOFTWARE_ERROR';
      readonly message: string;
      readonly detail?: string;
    };

export type RunStatus = RunState['status'];

export type ExampleCategory =
  'ACCEPTED_CLOSED' | 'ACCEPTED_OPEN' | 'REJECTED' | 'NESTED_BOUNDARY';

export type ExampleSequence = {
  readonly id: string;
  readonly title: string;
  readonly category: ExampleCategory;
  readonly description: string;
  readonly source: string;
  readonly expectedSummary: string;
};

export type PlaybackCallbacks = {
  readonly onPrevious: () => void;
  readonly onNextTransition: () => void;
  readonly onNextStatement: () => void;
  readonly onReset: () => void;
  readonly onTogglePlay: () => void;
  readonly onSeekFrame: (frameIndex: number) => void;
};

export type PlaybackControlsProps = PlaybackCallbacks & {
  readonly frame: SimulationFrame | null;
  readonly isPlaying: boolean;
  readonly canStepBackward: boolean;
  readonly canStepForward: boolean;
};

/** Nonce increments per click so repeated clicks on one line re-trigger editor focus. */
export type EditorFocusRequest = {
  readonly line: number;
  readonly nonce: number;
};

export type SequenceEditorProps = {
  readonly source: string;
  readonly activeLine: number | null;
  readonly focusRequest: EditorFocusRequest | null;
  readonly diagnostics: readonly ParseDiagnostic[];
  readonly rejection: RejectionInfo | null;
  readonly rejectionTargetId?: SavepointId | null;
  readonly onChangeSource: (nextSource: string) => void;
  readonly onValidate: () => void;
  readonly isPlaying?: boolean;
};

export type ResultPanelProps = {
  readonly runState: RunState;
  readonly currentFrame: SimulationFrame | null;
  readonly onFocusLine: (line: number) => void;
};

export type StackViewProps = {
  readonly frameIndex: number;
  readonly stack: StackSnapshot;
  readonly event: TransitionEvent | null;
  readonly hadPriorSearchPops?: boolean;
};

export type TransitionTraceProps = {
  readonly events: readonly TransitionEvent[];
  readonly selectedFrameIndex: number;
  readonly onSeekFrame: (frameIndex: number) => void;
};

export type StateDiagramProps = {
  readonly activeState: AutomatonState | null;
  readonly activeRule: RuleId | null;
  readonly transitionFromState?: AutomatonState | null;
  readonly isPlaying?: boolean;
  readonly frameIndex?: number;
};

export type FormalRulesProps = {
  readonly activeRule: RuleId | null;
  readonly isPlaying?: boolean;
};

export type SimulationStoreState = {
  readonly source: string;
  readonly selectedExampleId: string | null;
  readonly exampleLoadNonce: number;
  readonly runState: RunState;
  readonly selectedFrameIndex: number;
  readonly focusRequest: EditorFocusRequest | null;
  readonly isPlaying: boolean;
  readonly playbackIntervalMs: number;
};

export type SimulationStoreActions = PlaybackCallbacks & {
  readonly setSource: (nextSource: string) => void;
  readonly loadExample: (example: ExampleSequence) => void;
  readonly validateSource: () => void;
  readonly pause: () => void;
  readonly stopPlaybackTimer: () => void;
  readonly requestFocusLine: (line: number) => void;
};

export type SimulationStore = SimulationStoreState & SimulationStoreActions;

/**
 * Invariants: all panels read one SimulationFrame from selectSimulationFrame,
 * unmount stops any playback timer, and WorkspaceErrorBoundary isolates UI
 * crashes as SOFTWARE ERROR.
 */
import {
  Component,
  Suspense,
  lazy,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { FormalRules } from '../components/diagram/FormalRules.tsx';
import { StateDiagram } from '../components/diagram/StateDiagram.tsx';
import { SequenceEditor } from '../components/editor/SequenceEditor.tsx';
import {
  extractRejectionTargetId,
  hasPriorSearchPopsForEvent,
} from '../components/formatters.ts';
import { ResultPanel } from '../components/results/ResultPanel.tsx';
import { StackView } from '../components/stack/StackView.tsx';
import { PlaybackControls } from '../components/trace/PlaybackControls.tsx';
import { TransitionTrace } from '../components/trace/TransitionTrace.tsx';
import { DEFAULT_EXAMPLE, EXAMPLES } from '../data/examples.ts';
import {
  BOTTOM_SYMBOL,
  MAX_OPERATIONS_LIMIT,
  SAVEPOINT_IDS,
  type ParseDiagnostic,
  type StackSnapshot,
  type TransitionEvent,
} from '../engine/index.ts';
import {
  selectSimulationFrame,
  useSimulationStore,
} from '../stores/simulationStore.ts';
import type { ExampleCategory, ExampleSequence } from '../stores/types.ts';

export type AppProps = {
  readonly store?: typeof useSimulationStore;
};

type ErrorBoundaryProps = {
  readonly onReset: () => void;
  readonly children: ReactNode;
};

type ErrorBoundaryState = {
  readonly error: Error | null;
};

const INITIAL_STACK: StackSnapshot = Object.freeze([BOTTOM_SYMBOL]);
const EMPTY_DIAGNOSTICS: readonly ParseDiagnostic[] = Object.freeze([]);
const EMPTY_EVENTS: readonly TransitionEvent[] = Object.freeze([]);
const LIVE_LEDGER_ENABLED = import.meta.env.VITE_ENABLE_LIVE_LEDGER === 'true';
const LazyLiveLedgerPanel = LIVE_LEDGER_ENABLED
  ? lazy(() =>
      import('../components/ledger/LiveLedgerPanel.tsx').then((mod) => ({
        default: mod.LiveLedgerPanel,
      })),
    )
  : null;

const CATEGORY_ORDER: readonly ExampleCategory[] = [
  'ACCEPTED_CLOSED',
  'ACCEPTED_OPEN',
  'REJECTED',
  'NESTED_BOUNDARY',
];

const CATEGORY_LABELS: Record<ExampleCategory, string> = {
  ACCEPTED_CLOSED: 'Accepted (closed)',
  ACCEPTED_OPEN: 'Accepted (open scopes)',
  REJECTED: 'Rejected',
  NESTED_BOUNDARY: 'Nested boundaries',
};

const EXAMPLES_BY_CATEGORY: readonly {
  readonly category: ExampleCategory;
  readonly label: string;
  readonly items: readonly ExampleSequence[];
}[] = CATEGORY_ORDER.map((category) => ({
  category,
  label: CATEGORY_LABELS[category],
  items: EXAMPLES.filter((example) => example.category === category),
}));

class WorkspaceErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }

  private handleReset = (): void => {
    this.props.onReset();
    this.setState({ error: null });
  };

  render(): ReactNode {
    if (this.state.error !== null) {
      return (
        <main className="mx-auto max-w-3xl px-4 py-8">
          <div role="alert" className="tx-card p-6 text-purple-950">
            <span className="inline-block rounded-full bg-purple-800 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
              SOFTWARE ERROR
            </span>
            <h1 className="mt-2 text-lg font-semibold">
              Workspace rendering error
            </h1>
            <p className="mt-1 text-sm">
              TxGuard Studio encountered an unexpected internal software error.
              This is not a formal DPDA rejection.
            </p>
            <p className="mt-2 font-mono text-xs text-purple-900">
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="tx-btn mt-4 rounded-full bg-[#101010] px-4 py-2 text-sm font-semibold text-white hover:bg-[#292929] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010]"
            >
              Reset workspace
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}

function WorkspaceContent({
  store,
}: {
  readonly store: typeof useSimulationStore;
}) {
  const source = store((state) => state.source);
  const selectedExampleId = store((state) => state.selectedExampleId);
  const exampleLoadNonce = store((state) => state.exampleLoadNonce);
  const runState = store((state) => state.runState);
  const selectedFrameIndex = store((state) => state.selectedFrameIndex);
  const focusRequest = store((state) => state.focusRequest);
  const isPlaying = store((state) => state.isPlaying);

  const setSource = store((state) => state.setSource);
  const loadExample = store((state) => state.loadExample);
  const validateSource = store((state) => state.validateSource);
  const onPrevious = store((state) => state.onPrevious);
  const onNextTransition = store((state) => state.onNextTransition);
  const onNextStatement = store((state) => state.onNextStatement);
  const onReset = store((state) => state.onReset);
  const onTogglePlay = store((state) => state.onTogglePlay);
  const onSeekFrame = store((state) => state.onSeekFrame);
  const requestFocusLine = store((state) => state.requestFocusLine);

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const [pickerSync, setPickerSync] = useState(() => ({
    store,
    exampleLoadNonce,
    pickedExampleId: store.getState().selectedExampleId ?? DEFAULT_EXAMPLE.id,
  }));

  if (
    !Object.is(pickerSync.store, store) ||
    pickerSync.exampleLoadNonce !== exampleLoadNonce
  ) {
    setPickerSync({
      store,
      exampleLoadNonce,
      pickedExampleId: store.getState().selectedExampleId ?? DEFAULT_EXAMPLE.id,
    });
  }

  const pickedExampleId = pickerSync.pickedExampleId;
  const setPickedExampleId = (nextId: string) => {
    setPickerSync((prev) => ({ ...prev, pickedExampleId: nextId }));
  };

  useEffect(() => {
    return () => {
      store.getState().stopPlaybackTimer();
    };
  }, [store]);

  const pickedExample =
    EXAMPLES.find((example) => example.id === pickedExampleId) ??
    DEFAULT_EXAMPLE;

  const currentFrame = selectSimulationFrame(runState, selectedFrameIndex);
  const activeLine = currentFrame?.activeLine ?? null;
  const activeState = currentFrame?.state ?? null;
  const activeRule = currentFrame?.event?.rule ?? null;
  const transitionFromState = currentFrame?.event?.beforeState ?? null;

  const diagnostics =
    runState.status === 'INPUT_ERROR'
      ? runState.diagnostics
      : EMPTY_DIAGNOSTICS;
  const rejection =
    runState.status === 'VALIDATED' && runState.result.status === 'REJECTED'
      ? runState.result.rejection
      : null;
  const rejectionTargetId =
    runState.status === 'VALIDATED' && runState.result.status === 'REJECTED'
      ? (extractRejectionTargetId(runState.result) ?? null)
      : null;
  const events =
    runState.status === 'VALIDATED' ? runState.result.events : EMPTY_EVENTS;
  const hadPriorSearchPops =
    currentFrame?.event !== undefined &&
    currentFrame.event !== null &&
    hasPriorSearchPopsForEvent(events, currentFrame.event);

  const canStepBackward = currentFrame !== null && currentFrame.frameIndex > 0;
  const canStepForward =
    currentFrame !== null &&
    currentFrame.frameIndex < currentFrame.totalFrames - 1;

  const isDpdaOnly = leftCollapsed && rightCollapsed;
  const studioGridColsClass = isDpdaOnly
    ? 'lg:grid-cols-[44px_minmax(0,1fr)_44px]'
    : leftCollapsed
      ? 'lg:grid-cols-[44px_minmax(0,1fr)_minmax(265px,24%)]'
      : rightCollapsed
        ? 'lg:grid-cols-[minmax(250px,23%)_minmax(0,1fr)_44px]'
        : 'lg:grid-cols-[minmax(245px,22%)_minmax(480px,1fr)_minmax(265px,24%)]';

  const leftRailDotClass =
    runState.status === 'VALIDATED'
      ? runState.result.status === 'ACCEPTED'
        ? runState.result.closure === 'CLOSED'
          ? 'st-closed'
          : 'st-open'
        : 'st-rejected'
      : runState.status === 'IDLE'
        ? ''
        : 'st-error';

  return (
    <div className="min-h-screen text-[#101010]">
      <a
        href="#main-workspace"
        className="sr-only rounded-full bg-[#101010] px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to workspace
      </a>

      <main
        id="main-workspace"
        tabIndex={-1}
        className="mx-auto max-w-[1440px] px-3 sm:px-5"
      >
        <div className="flex flex-col py-2.5 lg:grid lg:h-[100dvh] lg:min-h-[600px] lg:max-h-[1040px] lg:grid-rows-[auto_minmax(0,1fr)] lg:gap-3 lg:py-3">
          <header className="flex flex-wrap items-center justify-between gap-2 pb-2.5 lg:pb-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[20px] leading-6 font-semibold tracking-[-0.03em] text-[#101010]">
                TxGuard Studio
              </h1>

              <button
                type="button"
                aria-pressed={isDpdaOnly}
                onClick={() => {
                  if (isDpdaOnly) {
                    setLeftCollapsed(false);
                    setRightCollapsed(false);
                  } else {
                    setLeftCollapsed(true);
                    setRightCollapsed(true);
                  }
                }}
                className={`tx-btn rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  isDpdaOnly
                    ? 'border-[#101010] bg-[#101010] text-[#daed6d] hover:bg-[#292929]'
                    : 'border-black/[0.08] bg-white/90 text-[#101010] hover:bg-[#f4f4f2]'
                }`}
              >
                DPDA only
              </button>

              {LIVE_LEDGER_ENABLED ? (
                <a
                  href="#live-ledger-section"
                  className="tx-nav-link rounded-full border border-black/[0.08] bg-white/90 px-3 py-1 text-xs font-semibold text-[#5c5b59] hover:bg-[#f4f4f2] hover:text-[#101010]"
                >
                  Live Ledger
                </a>
              ) : (
                <a
                  href="#formal-rules-section"
                  className="tx-nav-link rounded-full border border-black/[0.08] bg-white/90 px-3 py-1 text-xs font-semibold text-[#5c5b59] hover:bg-[#f4f4f2] hover:text-[#101010]"
                >
                  Formal Rules
                </a>
              )}
            </div>

            <section
              id="examples-section"
              tabIndex={-1}
              aria-label="Curated examples"
              className="flex flex-wrap items-center gap-2"
            >
              <label htmlFor="example-sequence-select" className="sr-only">
                Example sequence
              </label>
              <select
                id="example-sequence-select"
                aria-label="Example sequence"
                title={`${pickedExample.description} (${pickedExample.expectedSummary})`}
                value={pickedExample.id}
                onChange={(event) => setPickedExampleId(event.target.value)}
                className="w-full min-w-0 truncate rounded-full border border-black/[0.08] bg-white/90 px-3 py-1 text-xs font-medium text-[#101010] focus:border-[#101010] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#101010]/20 sm:w-auto sm:max-w-[330px] sm:min-w-[230px] sm:text-[13px]"
              >
                {EXAMPLES_BY_CATEGORY.map((group) => (
                  <optgroup key={group.category} label={group.label}>
                    {group.items.map((example) => (
                      <option key={example.id} value={example.id}>
                        {example.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              <button
                type="button"
                onClick={() => loadExample(pickedExample)}
                className="tx-btn rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-1 text-xs font-semibold text-[#101010] hover:bg-[#f4f4f2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#101010] sm:text-[13px]"
              >
                Load example
              </button>

              {selectedExampleId !== null ? (
                <span className="rounded-full bg-[#daed6d] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#101010]">
                  Loaded: {selectedExampleId}
                </span>
              ) : null}
            </section>
          </header>

          <div
            className={`grid grid-cols-1 gap-3 transition-[grid-template-columns] duration-200 lg:h-full lg:min-h-0 ${studioGridColsClass}`}
          >
            <div className="relative min-w-0 lg:h-full lg:min-h-0">
              {leftCollapsed ? (
                <div className="tx-card h-full overflow-hidden p-0">
                  <button
                    type="button"
                    aria-label="Expand Sequence panel"
                    title="Expand Sequence"
                    onClick={() => setLeftCollapsed(false)}
                    className="tx-panel-rail"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                    <span className="tx-rail-label">Sequence</span>
                    <span
                      className={`tx-rail-dot ${leftRailDotClass}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              ) : null}

              <div
                className={
                  leftCollapsed
                    ? 'hidden'
                    : 'tx-card flex h-full min-h-0 flex-col gap-2.5 p-3.5'
                }
              >
                <SequenceEditor
                  embedded
                  source={source}
                  activeLine={activeLine}
                  focusRequest={focusRequest}
                  diagnostics={diagnostics}
                  rejection={rejection}
                  rejectionTargetId={rejectionTargetId}
                  onChangeSource={setSource}
                  onValidate={validateSource}
                  isPlaying={isPlaying}
                />

                <ResultPanel
                  embedded
                  runState={runState}
                  currentFrame={currentFrame}
                  onFocusLine={requestFocusLine}
                />

                <button
                  type="button"
                  aria-label="Collapse Sequence panel"
                  title="Collapse Sequence"
                  onClick={() => setLeftCollapsed(true)}
                  className="tx-panel-icon-btn absolute top-3 right-3 z-10"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="tx-card flex min-w-0 flex-col gap-2.5 p-3.5 lg:h-full lg:min-h-0">
              <StateDiagram
                embedded
                activeState={activeState}
                activeRule={activeRule}
                transitionFromState={transitionFromState}
                isPlaying={isPlaying}
                frameIndex={currentFrame?.frameIndex}
              />

              <StackView
                embedded
                frameIndex={currentFrame?.frameIndex ?? 0}
                stack={currentFrame?.stack ?? INITIAL_STACK}
                event={currentFrame?.event ?? null}
                hadPriorSearchPops={hadPriorSearchPops}
              />

              <section
                aria-label="Simulation playback"
                className="tx-obsidian-dock shrink-0 rounded-[14px] px-3.5 py-2.5"
              >
                <h2 className="sr-only">Playback Controls</h2>
                <PlaybackControls
                  frame={currentFrame}
                  isPlaying={isPlaying}
                  canStepBackward={canStepBackward}
                  canStepForward={canStepForward}
                  onPrevious={onPrevious}
                  onNextTransition={onNextTransition}
                  onNextStatement={onNextStatement}
                  onReset={onReset}
                  onTogglePlay={onTogglePlay}
                  onSeekFrame={onSeekFrame}
                />
              </section>
            </div>

            <div className="relative min-w-0 lg:h-full lg:min-h-0">
              {rightCollapsed ? (
                <div className="tx-card h-full overflow-hidden p-0">
                  <button
                    type="button"
                    aria-label="Expand Trace panel"
                    title="Expand Trace"
                    onClick={() => setRightCollapsed(false)}
                    className="tx-panel-rail"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                    <span className="tx-rail-label">Trace</span>
                    <span className="tx-rail-badge">{events.length}</span>
                  </button>
                </div>
              ) : null}

              <div className={rightCollapsed ? 'hidden' : 'h-full min-h-0'}>
                <TransitionTrace
                  events={events}
                  selectedFrameIndex={currentFrame?.frameIndex ?? 0}
                  onSeekFrame={onSeekFrame}
                />
                <button
                  type="button"
                  aria-label="Collapse Trace panel"
                  title="Collapse Trace"
                  onClick={() => setRightCollapsed(true)}
                  className="tx-panel-icon-btn absolute top-3 right-3 z-10"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-6 pb-8">
          <nav
            aria-label="Workspace sections"
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-black/[0.08] bg-white/90 p-1 text-xs font-semibold text-[#5c5b59]"
          >
            {LIVE_LEDGER_ENABLED ? (
              <a
                href="#live-ledger-section"
                className="tx-nav-link rounded-full px-3 py-1 hover:bg-[#f4f4f2] hover:text-[#101010]"
              >
                Live Ledger
              </a>
            ) : null}
            <a
              href="#formal-rules-section"
              className="tx-nav-link rounded-full px-3 py-1 hover:bg-[#f4f4f2] hover:text-[#101010]"
            >
              Formal Rules
            </a>
            <a
              href="#about-section"
              className="tx-nav-link rounded-full px-3 py-1 hover:bg-[#f4f4f2] hover:text-[#101010]"
            >
              About
            </a>
          </nav>

          {LazyLiveLedgerPanel !== null ? (
            <Suspense fallback={null}>
              <LazyLiveLedgerPanel
                onSyncToStudio={(controlSource) => {
                  setSource(controlSource);
                  validateSource();
                }}
              />
            </Suspense>
          ) : null}

          <div id="formal-rules-section" tabIndex={-1}>
            <FormalRules activeRule={activeRule} isPlaying={isPlaying} />
          </div>

          <section
            id="about-section"
            tabIndex={-1}
            aria-label="About TxGuard Studio"
            className="tx-card space-y-2 p-5 text-xs text-[#5c5b59]"
          >
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#101010]">
              About TxGuard Studio
            </h2>
            <p>
              Formal model{' '}
              <span className="font-mono text-[#101010]">
                M = (Q, Σ, Γ, δ, q₀, Z₀, F)
              </span>{' '}
              validates abstract transaction-scope sequences using{' '}
              <span className="font-mono text-[#101010]">BEGIN</span>,{' '}
              <span className="font-mono text-[#101010]">COMMIT</span>,{' '}
              <span className="font-mono text-[#101010]">SAVE(x)</span>,{' '}
              <span className="font-mono text-[#101010]">ROLLBACK(x)</span>, and{' '}
              <span className="font-mono text-[#101010]">RELEASE(x)</span> for{' '}
              <span className="font-mono text-[#101010]">
                ID = {'{'}
                {SAVEPOINT_IDS.join(', ')}
                {'}'}
              </span>
              .
            </p>
            <p>
              Inputs exceeding {MAX_OPERATIONS_LIMIT.toLocaleString('en-US')}{' '}
              operations report{' '}
              <span className="font-semibold text-[#101010]">
                APPLICATION LIMIT
              </span>{' '}
              before DPDA execution.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}

export function App({ store = useSimulationStore }: AppProps = {}) {
  return (
    <WorkspaceErrorBoundary onReset={() => store.getState().setSource('')}>
      <WorkspaceContent store={store} />
    </WorkspaceErrorBoundary>
  );
}

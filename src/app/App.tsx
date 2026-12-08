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
  useRef,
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

  const [showDpda, setShowDpda] = useState(false);
  const [showTrace, setShowTrace] = useState(false);
  const [diagramExpanded, setDiagramExpanded] = useState(false);
  const [draftBeforeImport, setDraftBeforeImport] = useState<string | null>(
    null,
  );
  const sequencePanelRef = useRef<HTMLDivElement>(null);
  const diagramPanelRef = useRef<HTMLDivElement>(null);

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
    setDraftBeforeImport(null);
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

  const isDefaultFocus = !showDpda && !showTrace;
  const isDiagramExpanded = showDpda && diagramExpanded;
  const isTraceVisible = showTrace && !isDiagramExpanded;

  function toggleDpda() {
    if (showDpda) {
      store.getState().stopPlaybackTimer();
      setDiagramExpanded(false);
      setShowDpda(false);
      return;
    }
    setShowDpda(true);
  }

  function toggleTrace() {
    if (isTraceVisible) {
      setShowTrace(false);
      return;
    }
    setDiagramExpanded(false);
    setShowTrace(true);
  }

  function openDpda() {
    setShowDpda(true);
  }

  function openTrace() {
    setShowTrace(true);
  }

  function toggleExpandedDiagram() {
    setShowDpda(true);
    setDiagramExpanded((current) => !current);

    if (window.matchMedia?.('(max-width: 1023px)').matches) {
      requestAnimationFrame(() => {
        diagramPanelRef.current?.scrollIntoView?.({ block: 'start' });
      });
    }
  }

  function importControlLines(controlSource: string) {
    const previousSource = store.getState().source;
    if (controlSource !== previousSource) {
      setDraftBeforeImport(previousSource);
      setSource(controlSource);
    }
    validateSource();
    setDiagramExpanded(false);
    sequencePanelRef.current?.scrollIntoView?.({
      block: 'start',
      behavior: 'instant',
    });
    requestFocusLine(1);
  }

  function undoLedgerImport() {
    if (draftBeforeImport === null) return;

    setDraftBeforeImport(null);
    setSource(draftBeforeImport);
    requestFocusLine(1);
  }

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
              <div className="flex items-center gap-2">
                <svg
                  data-testid="txguard-brand-mark"
                  aria-hidden="true"
                  focusable="false"
                  viewBox="0 0 256 256"
                  className="h-7 w-7 shrink-0"
                >
                  <rect
                    x="0"
                    y="0"
                    width="256"
                    height="256"
                    rx="56"
                    fill="#101010"
                  />
                  <g
                    fill="#ffffff"
                    transform="translate(35.84 35.84) scale(0.72)"
                  >
                    <path d="M55 42 H71 A10 10 0 0 1 81 52 V156 A18 18 0 0 0 99 174 H203 A10 10 0 0 1 213 184 V200 A10 10 0 0 1 203 210 H99 A54 54 0 0 1 45 156 V52 A10 10 0 0 1 55 42 Z" />
                    <path d="M108 42 H122 A9 9 0 0 1 131 51 V114 A10 10 0 0 0 141 124 H204 A9 9 0 0 1 213 133 V147 A9 9 0 0 1 204 156 H141 A42 42 0 0 1 99 114 V51 A9 9 0 0 1 108 42 Z" />
                    <path d="M165 42 H197 A16 16 0 0 1 213 58 V90 A16 16 0 0 1 197 106 H165 A16 16 0 0 1 149 90 V58 A16 16 0 0 1 165 42 Z" />
                  </g>
                </svg>
                <h1 className="text-[24px] leading-[30px] font-semibold tracking-[-0.03em] text-white">
                  TxGuard Studio
                </h1>
              </div>

              <button
                type="button"
                aria-pressed={showDpda}
                aria-controls={showDpda ? 'studio-dpda-panel' : undefined}
                onClick={toggleDpda}
                className={`tx-btn rounded-full border px-3 py-1 text-[13px] font-semibold ${
                  showDpda
                    ? 'border-transparent bg-[#101010] text-[#daed6d] hover:bg-[#292929]'
                    : 'border-black/[0.08] bg-white text-[#101010] hover:bg-[#f4f4f2]'
                }`}
              >
                DPDA
              </button>

              <button
                type="button"
                aria-pressed={isTraceVisible}
                aria-controls={
                  isTraceVisible ? 'studio-trace-panel' : undefined
                }
                onClick={toggleTrace}
                className={`tx-btn inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold ${
                  isTraceVisible
                    ? 'border-transparent bg-[#101010] text-[#daed6d] hover:bg-[#292929]'
                    : 'border-black/[0.08] bg-white text-[#101010] hover:bg-[#f4f4f2]'
                }`}
              >
                <span>Trace</span>
                {events.length > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-px font-mono text-[11px] tabular-nums ${
                      isTraceVisible
                        ? 'bg-white/15 text-[#daed6d]'
                        : 'bg-[#f4f4f2] text-[#5c5b59]'
                    }`}
                  >
                    {events.length}
                  </span>
                ) : null}
              </button>

              {LIVE_LEDGER_ENABLED ? (
                <a
                  href="#live-ledger-section"
                  className="tx-nav-link rounded-full border border-black/[0.08] bg-white/90 px-3 py-1 text-[13px] font-semibold text-[#5c5b59] hover:bg-[#f4f4f2] hover:text-[#101010]"
                >
                  Live Ledger
                </a>
              ) : (
                <a
                  href="#formal-rules-section"
                  className="tx-nav-link rounded-full border border-black/[0.08] bg-white/90 px-3 py-1 text-[13px] font-semibold text-[#5c5b59] hover:bg-[#f4f4f2] hover:text-[#101010]"
                >
                  Formal Rules
                </a>
              )}
            </div>

            <section
              id="examples-section"
              tabIndex={-1}
              aria-label="Curated examples"
              data-loaded-example={selectedExampleId ?? undefined}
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
                className="tx-select w-full min-w-0 truncate rounded-full border border-black/[0.08] bg-white/90 px-3 py-1 text-[13px] font-medium text-[#101010] focus:border-[#101010] focus:bg-white sm:w-auto sm:max-w-[330px] sm:min-w-[230px]"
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
                className="tx-btn rounded-full border border-black/[0.08] bg-white/90 px-3.5 py-1 text-[13px] font-semibold text-[#101010] hover:bg-[#f4f4f2]"
              >
                Load example
              </button>

              {selectedExampleId !== null ? (
                <span aria-live="polite" className="sr-only">
                  Loaded: {selectedExampleId}
                </span>
              ) : null}
            </section>
          </header>

          <div
            data-testid="studio-grid"
            data-show-dpda={showDpda ? 'true' : 'false'}
            data-show-trace={showTrace ? 'true' : 'false'}
            data-diagram-expanded={isDiagramExpanded ? 'true' : 'false'}
            className={`tx-studio-grid gap-3 lg:h-full lg:min-h-0 ${
              isDefaultFocus ? 'mx-auto w-full max-w-[1040px]' : ''
            }`}
          >
            {/* Keep SequenceEditor mounted while expanded so Monaco preserves undo history and state. */}
            <div
              ref={sequencePanelRef}
              id="studio-sequence-panel"
              hidden={isDiagramExpanded}
              aria-hidden={isDiagramExpanded}
              inert={isDiagramExpanded}
              className={`tx-card min-w-0 p-3.5 lg:h-full lg:min-h-0 ${
                isDiagramExpanded
                  ? 'hidden'
                  : isDefaultFocus
                    ? 'grid gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(290px,1fr)]'
                    : 'flex flex-col gap-2.5'
              }`}
            >
              <SequenceEditor
                embedded
                source={source}
                activeLine={activeLine}
                focusRequest={focusRequest}
                diagnostics={diagnostics}
                rejection={rejection}
                rejectionTargetId={rejectionTargetId}
                onChangeSource={(nextSource) => {
                  setDraftBeforeImport(null);
                  setSource(nextSource);
                }}
                onValidate={validateSource}
                onUndoLedgerImport={
                  draftBeforeImport === null ? undefined : undoLedgerImport
                }
                isPlaying={isPlaying}
              />

              <ResultPanel
                embedded
                spacious={isDefaultFocus}
                runState={runState}
                currentFrame={currentFrame}
                onFocusLine={requestFocusLine}
                onInspectDpda={showDpda ? undefined : openDpda}
                onOpenTrace={showTrace ? undefined : openTrace}
              />
            </div>

            {showDpda ? (
              <div
                ref={diagramPanelRef}
                id="studio-dpda-panel"
                data-expanded={isDiagramExpanded ? 'true' : undefined}
                className="tx-card tx-diagram-panel tx-panel-enter flex min-w-0 scroll-mt-2 flex-col gap-2.5 p-3.5 lg:h-full lg:min-h-0"
              >
                <StateDiagram
                  embedded
                  expanded={isDiagramExpanded}
                  onToggleExpanded={toggleExpandedDiagram}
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
            ) : null}

            {isTraceVisible ? (
              <div
                id="studio-trace-panel"
                className="tx-card tx-panel-enter relative min-w-0 lg:h-full lg:min-h-0"
              >
                <TransitionTrace
                  embedded
                  events={events}
                  selectedFrameIndex={currentFrame?.frameIndex ?? 0}
                  onSeekFrame={onSeekFrame}
                />
                <button
                  type="button"
                  aria-label="Hide Trace panel"
                  title="Hide Trace"
                  onClick={() => setShowTrace(false)}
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
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            ) : null}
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
              <LazyLiveLedgerPanel onSyncToStudio={importControlLines} />
            </Suspense>
          ) : null}

          <div id="formal-rules-section" tabIndex={-1}>
            <FormalRules activeRule={activeRule} isPlaying={isPlaying} />
          </div>

          <section
            id="about-section"
            tabIndex={-1}
            aria-label="About TxGuard Studio"
            className="tx-card space-y-2 p-5 text-[13px] text-[#5c5b59]"
          >
            <h2 className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[#101010]">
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

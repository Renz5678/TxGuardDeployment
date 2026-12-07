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
          <div
            role="alert"
            className="rounded-lg border border-purple-300 bg-purple-50 p-5 text-purple-950 shadow-xs"
          >
            <span className="inline-block rounded bg-purple-800 px-2 py-0.5 text-xs font-semibold tracking-wide text-white uppercase">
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
              className="tx-btn mt-4 rounded-md bg-purple-800 px-3 py-1.5 text-sm font-semibold text-white hover:bg-purple-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-700"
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main-workspace"
        className="sr-only rounded bg-slate-900 px-3 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
      >
        Skip to workspace
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              TxGuard Studio
            </h1>
            <p className="text-xs text-slate-600">
              DPDA Transaction Scope Validator ·{' '}
              <span className="font-mono">
                ID = {'{'}
                {SAVEPOINT_IDS.join(', ')}
                {'}'}
              </span>
            </p>
          </div>

          <nav
            aria-label="Workspace sections"
            className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-700"
          >
            <a
              href="#examples-section"
              className="tx-nav-link rounded px-1.5 py-1 hover:text-slate-950"
            >
              Examples
            </a>
            {LIVE_LEDGER_ENABLED ? (
              <a
                href="#live-ledger-section"
                className="tx-nav-link rounded px-1.5 py-1 hover:text-slate-950"
              >
                Live Ledger
              </a>
            ) : null}
            <a
              href="#formal-rules-section"
              className="tx-nav-link rounded px-1.5 py-1 hover:text-slate-950"
            >
              Formal Rules
            </a>
            <a
              href="#about-section"
              className="tx-nav-link rounded px-1.5 py-1 hover:text-slate-950"
            >
              About
            </a>
          </nav>
        </div>
      </header>

      <main
        id="main-workspace"
        tabIndex={-1}
        className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6"
      >
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <section
              id="examples-section"
              tabIndex={-1}
              aria-label="Curated examples"
              className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="example-sequence-select"
                  className="text-sm font-semibold tracking-wide text-slate-900 uppercase"
                >
                  Example sequence
                </label>
                {selectedExampleId !== null ? (
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                    Loaded: {selectedExampleId}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  id="example-sequence-select"
                  aria-label="Example sequence"
                  value={pickedExample.id}
                  onChange={(event) => setPickedExampleId(event.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-500"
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
                  className="tx-btn rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  Load example
                </button>
              </div>

              <p className="text-xs text-slate-700">
                {pickedExample.description}
              </p>
              <p className="font-mono text-xs text-slate-600">
                Expected: {pickedExample.expectedSummary}
              </p>
            </section>

            <SequenceEditor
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
              runState={runState}
              currentFrame={currentFrame}
              onFocusLine={requestFocusLine}
            />

            <section
              aria-label="Simulation playback"
              className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
            >
              <h2 className="text-sm font-semibold tracking-wide text-slate-900 uppercase">
                Playback Controls
              </h2>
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

          <div className="space-y-4 lg:col-span-7">
            <StateDiagram
              activeState={activeState}
              activeRule={activeRule}
              transitionFromState={transitionFromState}
              isPlaying={isPlaying}
              frameIndex={currentFrame?.frameIndex}
            />

            <StackView
              frameIndex={currentFrame?.frameIndex ?? 0}
              stack={currentFrame?.stack ?? INITIAL_STACK}
              event={currentFrame?.event ?? null}
              hadPriorSearchPops={hadPriorSearchPops}
            />

            <TransitionTrace
              events={events}
              selectedFrameIndex={currentFrame?.frameIndex ?? 0}
              onSeekFrame={onSeekFrame}
            />
          </div>
        </div>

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
          className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-700 shadow-xs"
        >
          <h2 className="text-sm font-semibold tracking-wide text-slate-900 uppercase">
            About TxGuard Studio
          </h2>
          <p>
            Formal model{' '}
            <span className="font-mono">M = (Q, Σ, Γ, δ, q₀, Z₀, F)</span>{' '}
            validates abstract transaction-scope sequences using{' '}
            <span className="font-mono">BEGIN</span>,{' '}
            <span className="font-mono">COMMIT</span>,{' '}
            <span className="font-mono">SAVE(x)</span>,{' '}
            <span className="font-mono">ROLLBACK(x)</span>, and{' '}
            <span className="font-mono">RELEASE(x)</span> for{' '}
            <span className="font-mono">
              ID = {'{'}
              {SAVEPOINT_IDS.join(', ')}
              {'}'}
            </span>
            . This notation is an abstract control language, not SQL execution.
          </p>
          <p>
            To keep browser trace playback responsive, the store enforces a
            defensive application limit of{' '}
            {MAX_OPERATIONS_LIMIT.toLocaleString('en-US')} operations before
            calling the pure DPDA validator. Exceeding this limit reports{' '}
            <span className="font-semibold">APPLICATION LIMIT</span> rather than
            a formal DPDA rejection.
          </p>
        </section>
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

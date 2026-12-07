/**
 * Monaco Editor wrapper with locally bundled offline workers and txguard token rules.
 * Invariants: renders an accessible outside-Monaco summary for screen readers,
 * falls back to an accessible textarea when Worker or Monaco init fails, and
 * isolates focusRequest triggers from routine source edits.
 */
import type * as Monaco from 'monaco-editor/editor/editor.api.js';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import { useEffect, useRef, useState } from 'react';
import { SAVEPOINT_IDS, formatDiagnostic } from '../../engine/index.ts';
import type { SequenceEditorProps } from '../../stores/types.ts';
import { loadMonaco, type MonacoApi } from './loadMonaco.ts';

type MonacoModule = MonacoApi;

type MonacoGlobal = typeof globalThis & {
  MonacoEnvironment?: {
    getWorker: (workerId: string, label: string) => Worker;
  };
};

type MarkerControllerContribution = Monaco.editor.IEditorContribution & {
  close?: (focusEditor?: boolean) => void;
};

const TXGUARD_LANGUAGE_ID = 'txguard';
const ALLOWED_IDS_LABEL = SAVEPOINT_IDS.join(', ');
const ID_PATTERN = new RegExp(`\\b(?:${SAVEPOINT_IDS.join('|')})\\b`);

function ensureMonacoSetup(monacoModule: MonacoModule): void {
  const globalObj = globalThis as MonacoGlobal;
  if (!globalObj.MonacoEnvironment?.getWorker) {
    globalObj.MonacoEnvironment = {
      getWorker: () => new EditorWorker(),
    };
  }

  const alreadyRegistered = monacoModule.languages
    .getLanguages()
    .some((language) => language.id === TXGUARD_LANGUAGE_ID);

  if (!alreadyRegistered) {
    monacoModule.languages.register({ id: TXGUARD_LANGUAGE_ID });
    monacoModule.languages.setMonarchTokensProvider(TXGUARD_LANGUAGE_ID, {
      tokenizer: {
        root: [
          [/\b(?:BEGIN|COMMIT|SAVE|ROLLBACK|RELEASE)\b/, 'keyword'],
          [ID_PATTERN, 'variable.parameter'],
          [/[()]/, 'delimiter.parenthesis'],
        ],
      },
    });
  }
}

function clampLine(line: number, lineCount: number): number {
  if (!Number.isFinite(line) || line < 1) {
    return 1;
  }
  const integerLine = Math.trunc(line);
  if (integerLine > lineCount) {
    return lineCount;
  }
  return integerLine;
}

function getModelLineCount(
  model: Monaco.editor.ITextModel | null,
  fallbackText: string,
): number {
  if (model !== null && typeof model.getLineCount === 'function') {
    return Math.max(1, model.getLineCount());
  }
  return fallbackText === '' ? 1 : fallbackText.split(/\r?\n/).length;
}

function getLineOffsets(
  text: string,
  targetLine: number,
): { readonly start: number; readonly end: number } {
  const lines = text.split(/\r?\n/);
  const clamped = clampLine(targetLine, Math.max(1, lines.length));
  let start = 0;

  for (let index = 0; index < clamped - 1; index += 1) {
    start += (lines[index]?.length ?? 0) + 1;
  }

  const lineLength = lines[clamped - 1]?.length ?? 0;
  return { start, end: start + lineLength };
}

function getValidateShortcutLabel(): 'Command+Enter' | 'Ctrl+Enter' {
  if (typeof navigator === 'undefined') {
    return 'Ctrl+Enter';
  }
  // Match Monaco KeyMod.CtrlCmd platform detection (Macintosh / iOS -> Command+Enter).
  const { userAgent, platform, maxTouchPoints } = navigator;
  const isMacintosh = userAgent.includes('Macintosh') || /Mac/i.test(platform);
  const isIOS =
    (userAgent.includes('iPad') || userAgent.includes('iPhone')) &&
    maxTouchPoints > 0;
  return isMacintosh || isIOS ? 'Command+Enter' : 'Ctrl+Enter';
}

export function SequenceEditor({
  source,
  activeLine,
  focusRequest,
  diagnostics,
  rejection,
  rejectionTargetId = null,
  onChangeSource,
  onValidate,
  isPlaying = false,
}: SequenceEditorProps) {
  const [useFallback, setUseFallback] = useState(
    () => typeof Worker !== 'function',
  );
  const [monacoReady, setMonacoReady] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const monacoRef = useRef<MonacoModule | null>(null);
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const modelRef = useRef<Monaco.editor.ITextModel | null>(null);
  const decorationsRef =
    useRef<Monaco.editor.IEditorDecorationsCollection | null>(null);
  const hasActiveMarkersRef = useRef(false);
  const hasActiveDecorationsRef = useRef(false);
  const isSyncingModelRef = useRef(false);
  const onChangeSourceRef = useRef(onChangeSource);
  const onValidateRef = useRef(onValidate);
  const sourceRef = useRef(source);

  useEffect(() => {
    onChangeSourceRef.current = onChangeSource;
    onValidateRef.current = onValidate;
  }, [onChangeSource, onValidate]);

  useEffect(() => {
    sourceRef.current = source;
  }, [source]);

  useEffect(() => {
    if (useFallback || containerRef.current === null) {
      return;
    }

    let cancelled = false;
    let editor: Monaco.editor.IStandaloneCodeEditor | null = null;
    let model: Monaco.editor.ITextModel | null = null;
    let changeSubscription: Monaco.IDisposable | null = null;
    let decorations: Monaco.editor.IEditorDecorationsCollection | null = null;

    void (async () => {
      try {
        // Load trimmed Monaco core and contributions on demand so browser tests work offline without slowing jsdom fallback tests.
        const monacoModule = await loadMonaco();
        if (cancelled || containerRef.current === null) {
          return;
        }

        ensureMonacoSetup(monacoModule);
        model = monacoModule.editor.createModel(
          sourceRef.current,
          TXGUARD_LANGUAGE_ID,
        );
        editor = monacoModule.editor.create(containerRef.current, {
          model,
          automaticLayout: true,
          minimap: { enabled: false },
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          wordWrap: 'off',
          fontSize: 14,
          tabSize: 2,
          // Let Tab / Shift+Tab leave Monaco so keyboard users are never trapped.
          tabFocusMode: true,
          quickSuggestions: false,
          suggestOnTriggerCharacters: false,
          wordBasedSuggestions: 'off',
          tabCompletion: 'off',
          ariaLabel: 'Transaction sequence editor',
        });
        decorations = editor.createDecorationsCollection();

        editor.addAction({
          id: 'txguard.validate',
          label: 'Validate sequence',
          keybindings: [
            monacoModule.KeyMod.CtrlCmd | monacoModule.KeyCode.Enter,
          ],
          run: () => {
            onValidateRef.current();
          },
        });

        changeSubscription = model.onDidChangeContent(() => {
          if (isSyncingModelRef.current || model === null) {
            return;
          }
          onChangeSourceRef.current(model.getValue());
        });

        monacoRef.current = monacoModule;
        modelRef.current = model;
        editorRef.current = editor;
        decorationsRef.current = decorations;
        setMonacoReady(true);
      } catch {
        if (!cancelled) {
          setUseFallback(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      changeSubscription?.dispose();
      decorations?.clear();
      editor?.dispose();
      model?.dispose();
      decorationsRef.current = null;
      hasActiveMarkersRef.current = false;
      hasActiveDecorationsRef.current = false;
      editorRef.current = null;
      modelRef.current = null;
      monacoRef.current = null;
      setMonacoReady(false);
    };
  }, [useFallback]);

  useEffect(() => {
    const model = modelRef.current;
    if (useFallback || !monacoReady || model === null) {
      return;
    }
    if (model.getValue() !== source) {
      isSyncingModelRef.current = true;
      model.setValue(source);
      isSyncingModelRef.current = false;
    }
  }, [source, monacoReady, useFallback]);

  useEffect(() => {
    const monacoModule = monacoRef.current;
    const model = modelRef.current;
    const decorations = decorationsRef.current;
    if (
      useFallback ||
      !monacoReady ||
      monacoModule === null ||
      model === null
    ) {
      return;
    }

    if (
      activeLine === null &&
      diagnostics.length === 0 &&
      rejection === null &&
      !hasActiveMarkersRef.current &&
      !hasActiveDecorationsRef.current
    ) {
      return;
    }

    const lineCount = getModelLineCount(model, source);
    const markers: Monaco.editor.IMarkerData[] = diagnostics.map((diag) => {
      const targetLine = clampLine(diag.line, lineCount);
      return {
        severity: monacoModule.MarkerSeverity.Error,
        message: diag.message,
        startLineNumber: targetLine,
        startColumn: 1,
        endLineNumber: targetLine,
        endColumn: model.getLineMaxColumn(targetLine),
      };
    });

    if (rejection !== null) {
      const targetLine = clampLine(rejection.line, lineCount);
      const formatted = formatDiagnostic({
        code: rejection.code,
        line: rejection.line,
        rule: rejection.rule,
        targetId: rejectionTargetId ?? undefined,
      });
      markers.push({
        severity: monacoModule.MarkerSeverity.Error,
        message: formatted.message,
        startLineNumber: targetLine,
        startColumn: 1,
        endLineNumber: targetLine,
        endColumn: model.getLineMaxColumn(targetLine),
      });
    }

    if (markers.length > 0 || hasActiveMarkersRef.current) {
      monacoModule.editor.setModelMarkers(model, TXGUARD_LANGUAGE_ID, markers);
      hasActiveMarkersRef.current = markers.length > 0;

      if (markers.length === 0) {
        const editor = editorRef.current;
        if (editor !== null && typeof editor.getContribution === 'function') {
          const markerController =
            editor.getContribution<MarkerControllerContribution>(
              'editor.contrib.markerController',
            );
          markerController?.close?.(false);
        }
      }
    }

    if (decorations !== null) {
      const nextDecorations: Monaco.editor.IModelDeltaDecoration[] = [];
      const rejectedLine =
        rejection !== null ? clampLine(rejection.line, lineCount) : null;
      if (activeLine !== null) {
        const line = clampLine(activeLine, lineCount);
        if (line !== rejectedLine) {
          nextDecorations.push({
            range: {
              startLineNumber: line,
              startColumn: 1,
              endLineNumber: line,
              endColumn: 1,
            },
            options: {
              isWholeLine: true,
              className: 'txguard-line-active',
            },
          });
        }
      }
      if (rejectedLine !== null) {
        nextDecorations.push({
          range: {
            startLineNumber: rejectedLine,
            startColumn: 1,
            endLineNumber: rejectedLine,
            endColumn: 1,
          },
          options: {
            isWholeLine: true,
            className: 'txguard-line-rejected',
          },
        });
      }
      if (nextDecorations.length > 0 || hasActiveDecorationsRef.current) {
        decorations.set(nextDecorations);
        hasActiveDecorationsRef.current = nextDecorations.length > 0;
      }
    }
  }, [
    activeLine,
    diagnostics,
    rejection,
    rejectionTargetId,
    source,
    monacoReady,
    useFallback,
  ]);

  const focusLine = focusRequest?.line ?? null;
  const focusNonce = focusRequest?.nonce ?? null;

  useEffect(() => {
    if (focusLine === null || focusNonce === null) {
      return;
    }

    const currentSource = sourceRef.current;

    if (useFallback) {
      const textarea = textareaRef.current;
      if (textarea === null) {
        return;
      }
      const { start, end } = getLineOffsets(currentSource, focusLine);
      textarea.focus();
      textarea.setSelectionRange(start, end);
      return;
    }

    const editor = editorRef.current;
    if (!monacoReady || editor === null) {
      return;
    }
    const lineCount = getModelLineCount(modelRef.current, currentSource);
    const targetLine = clampLine(focusLine, lineCount);
    editor.revealLineInCenter(targetLine);
    editor.setPosition({ lineNumber: targetLine, column: 1 });
    editor.focus();
  }, [focusLine, focusNonce, monacoReady, useFallback]);

  const lineCount = source === '' ? 0 : source.split(/\r?\n/).length;
  const focusedLine =
    focusRequest !== null
      ? clampLine(focusRequest.line, Math.max(1, lineCount))
      : null;
  const validateShortcutLabel = getValidateShortcutLabel();

  return (
    <section
      aria-label="Transaction sequence editor panel"
      className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-slate-900 uppercase">
            Transaction Sequence Editor
          </h2>
          <p className="text-xs text-slate-600">
            Abstract notation only (not SQL):{' '}
            <code className="font-mono">BEGIN</code>,{' '}
            <code className="font-mono">COMMIT</code>,{' '}
            <code className="font-mono">SAVE(x)</code>,{' '}
            <code className="font-mono">ROLLBACK(x)</code>,{' '}
            <code className="font-mono">RELEASE(x)</code> with{' '}
            <code className="font-mono">
              ID = {'{'}
              {ALLOWED_IDS_LABEL}
              {'}'}
            </code>
          </p>
          <p className="text-xs text-slate-600">
            Tab / Shift+Tab leaves the editor; {validateShortcutLabel}{' '}
            validates.
          </p>
        </div>

        <button
          type="button"
          onClick={onValidate}
          className="tx-btn rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
        >
          Validate
        </button>
      </div>

      {useFallback ? (
        <textarea
          ref={textareaRef}
          aria-label="Transaction sequence editor"
          spellCheck={false}
          rows={10}
          value={source}
          onChange={(event) => onChangeSource(event.target.value)}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
              event.preventDefault();
              onValidate();
            }
          }}
          className="w-full rounded-md border border-slate-300 bg-slate-50 p-3 font-mono text-sm text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-500"
        />
      ) : (
        <div
          ref={containerRef}
          data-testid="monaco-editor-container"
          className="h-64 w-full overflow-hidden rounded-md border border-slate-300"
        />
      )}

      {/* Keep editor status readable outside Monaco for screen-reader users (Source §7.4). */}
      <div
        role="region"
        aria-label="Editor status summary"
        aria-live={isPlaying ? 'off' : 'polite'}
        className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700"
      >
        <p className="font-medium text-slate-900">
          {lineCount === 0
            ? '0 lines (empty sequence).'
            : `${lineCount} ${lineCount === 1 ? 'line' : 'lines'}.`}
          {activeLine !== null ? ` Active playback line: ${activeLine}.` : ''}
          {rejection !== null
            ? ` Rejected at line ${rejection.line} (${rejection.rule}).`
            : ''}
          {focusedLine !== null ? ` Focused on line ${focusedLine}.` : ''}
        </p>

        {diagnostics.length > 0 ? (
          <div className="mt-1 space-y-0.5 text-amber-900">
            <p className="font-semibold">
              {diagnostics.length} input{' '}
              {diagnostics.length === 1 ? 'error' : 'errors'}:
            </p>
            <ul className="list-disc pl-4">
              {diagnostics.map((diag, index) => (
                <li key={`${diag.line}-${diag.code}-${index}`}>
                  {diag.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}

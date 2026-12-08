import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const monacoSpies = vi.hoisted(() => {
  const registeredLanguages: Array<{ id: string }> = [];
  const monarchProviders: Array<{ languageId: string; definition: unknown }> =
    [];
  const modelMarkersCalls: Array<{
    owner: string;
    markers: Array<{
      severity: number;
      message: string;
      startLineNumber: number;
      endLineNumber: number;
    }>;
  }> = [];
  const decorationsSetCalls: Array<unknown[]> = [];
  const addedActions: Array<{
    id: string;
    keybindings: number[];
    run: () => void;
  }> = [];
  const revealLineInCenter = vi.fn();
  const setPosition = vi.fn();
  const focus = vi.fn();
  const editorDispose = vi.fn();
  const modelDispose = vi.fn();
  const subscriptionDispose = vi.fn();
  const decorationsClear = vi.fn();
  const markerControllerClose = vi.fn();
  const workerInstances: Array<{ type: string }> = [];
  const editorCreateOptions: Array<Record<string, unknown>> = [];

  let currentValue = '';
  let contentListener: (() => void) | null = null;
  let shouldThrowOnCreate = false;

  const model = {
    getValue: () => currentValue,
    setValue: vi.fn((next: string) => {
      currentValue = next;
    }),
    getFullModelRange: vi.fn(() => ({ startLineNumber: 1, startColumn: 1 })),
    pushStackElement: vi.fn(),
    pushEditOperations: vi.fn(
      (_selections: unknown[], edits: Array<{ text: string }>) => {
        currentValue = edits[0]?.text ?? '';
        contentListener?.();
      },
    ),
    getLineMaxColumn: vi.fn((line: number) => {
      const lines = currentValue.split(/\r?\n/);
      return (lines[line - 1]?.length ?? 0) + 1;
    }),
    onDidChangeContent: vi.fn((listener: () => void) => {
      contentListener = listener;
      return { dispose: subscriptionDispose };
    }),
    dispose: modelDispose,
  };

  const decorationsCollection = {
    set: vi.fn((decorations: unknown[]) => {
      decorationsSetCalls.push(decorations);
    }),
    clear: decorationsClear,
  };

  const editorInstance = {
    getModel: () => model,
    addAction: vi.fn(
      (action: { id: string; keybindings: number[]; run: () => void }) => {
        addedActions.push(action);
        return { dispose: vi.fn() };
      },
    ),
    createDecorationsCollection: vi.fn(() => decorationsCollection),
    revealLineInCenter,
    setPosition,
    focus,
    getContribution: vi.fn((id: string) =>
      id === 'editor.contrib.markerController'
        ? { close: markerControllerClose }
        : null,
    ),
    dispose: editorDispose,
  };

  class MockEditorWorker {
    readonly type = 'mock-monaco-worker';
    constructor() {
      workerInstances.push(this);
    }
  }

  return {
    registeredLanguages,
    monarchProviders,
    modelMarkersCalls,
    decorationsSetCalls,
    addedActions,
    revealLineInCenter,
    setPosition,
    focus,
    editorDispose,
    modelDispose,
    subscriptionDispose,
    decorationsClear,
    markerControllerClose,
    workerInstances,
    editorCreateOptions,
    model,
    editorInstance,
    MockEditorWorker,
    setShouldThrowOnCreate(value: boolean) {
      shouldThrowOnCreate = value;
    },
    getShouldThrowOnCreate() {
      return shouldThrowOnCreate;
    },
    reset() {
      registeredLanguages.length = 0;
      monarchProviders.length = 0;
      modelMarkersCalls.length = 0;
      decorationsSetCalls.length = 0;
      addedActions.length = 0;
      workerInstances.length = 0;
      editorCreateOptions.length = 0;
      currentValue = '';
      contentListener = null;
      shouldThrowOnCreate = false;
      revealLineInCenter.mockClear();
      setPosition.mockClear();
      focus.mockClear();
      editorDispose.mockClear();
      modelDispose.mockClear();
      subscriptionDispose.mockClear();
      decorationsClear.mockClear();
      markerControllerClose.mockClear();
      editorInstance.getContribution.mockClear();
      model.setValue.mockClear();
      model.pushStackElement.mockClear();
      model.pushEditOperations.mockClear();
      model.getLineMaxColumn.mockClear();
      model.onDidChangeContent.mockClear();
      editorInstance.addAction.mockClear();
      editorInstance.createDecorationsCollection.mockClear();
      decorationsCollection.set.mockClear();
    },
    emitUserInput(next: string) {
      currentValue = next;
      contentListener?.();
    },
  };
});

vi.mock('./loadMonaco.ts', () => ({
  loadMonaco: vi.fn(async () => ({
    KeyMod: { CtrlCmd: 2048 },
    KeyCode: { Enter: 3 },
    MarkerSeverity: { Error: 8, Warning: 4, Info: 2, Hint: 1 },
    languages: {
      getLanguages: () => monacoSpies.registeredLanguages,
      register: (lang: { id: string }) => {
        monacoSpies.registeredLanguages.push(lang);
      },
      setMonarchTokensProvider: (languageId: string, definition: unknown) => {
        monacoSpies.monarchProviders.push({ languageId, definition });
      },
    },
    editor: {
      createModel: vi.fn((initialValue: string) => {
        monacoSpies.model.setValue(initialValue);
        return monacoSpies.model;
      }),
      create: vi.fn((_container: unknown, options: Record<string, unknown>) => {
        monacoSpies.editorCreateOptions.push(options);
        if (monacoSpies.getShouldThrowOnCreate()) {
          throw new Error('Monaco worker startup failed');
        }
        return monacoSpies.editorInstance;
      }),
      setModelMarkers: vi.fn(
        (
          _model: unknown,
          owner: string,
          markers: Array<{
            severity: number;
            message: string;
            startLineNumber: number;
            endLineNumber: number;
          }>,
        ) => {
          monacoSpies.modelMarkersCalls.push({ owner, markers });
        },
      ),
    },
  })),
}));

vi.mock('monaco-editor/editor/editor.worker.js?worker', () => ({
  default: monacoSpies.MockEditorWorker,
}));

import { SequenceEditor } from './SequenceEditor.tsx';

describe('SequenceEditor Monaco integration and worker bundling', () => {
  beforeEach(() => {
    monacoSpies.reset();
    vi.stubGlobal('Worker', function MockWorker() {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('registers local offline worker, language tokens, markers, decorations, focus nonces, and cleanup', async () => {
    const onChangeSource = vi.fn();
    const onValidate = vi.fn();

    const { rerender, unmount } = render(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)\nCOMMIT\nSAVE(z)'}
        activeLine={2}
        focusRequest={null}
        diagnostics={[
          {
            line: 4,
            raw: 'SAVE(z)',
            code: 'UNSUPPORTED_SAVEPOINT_ID',
            message: 'Line 4: Unsupported identifier "z".',
          },
        ]}
        rejection={{
          rule: 'R12',
          line: 3,
          code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
        }}
        rejectionTargetId="a"
        onChangeSource={onChangeSource}
        onValidate={onValidate}
      />,
    );

    expect(screen.getByTestId('monaco-editor-container')).toBeInTheDocument();

    await waitFor(() => {
      expect(monacoSpies.modelMarkersCalls.length).toBeGreaterThan(0);
    });

    const env = (
      globalThis as {
        MonacoEnvironment?: {
          getWorker: (id: string, label: string) => unknown;
        };
      }
    ).MonacoEnvironment;
    expect(env).toBeDefined();
    env?.getWorker('txguard', 'txguard');
    expect(monacoSpies.workerInstances).toHaveLength(1);

    expect(monacoSpies.registeredLanguages).toEqual([{ id: 'txguard' }]);
    expect(monacoSpies.monarchProviders).toHaveLength(1);
    expect(monacoSpies.editorCreateOptions[0]?.tabFocusMode).toBe(true);
    expect(monacoSpies.editorCreateOptions[0]?.quickSuggestions).toBe(false);
    expect(monacoSpies.editorCreateOptions[0]?.suggestOnTriggerCharacters).toBe(
      false,
    );
    expect(monacoSpies.editorCreateOptions[0]?.wordBasedSuggestions).toBe(
      'off',
    );
    expect(monacoSpies.editorCreateOptions[0]?.tabCompletion).toBe('off');
    expect(monacoSpies.editorCreateOptions[0]?.ariaLabel).toBe(
      'Transaction sequence editor',
    );

    const lastMarkers =
      monacoSpies.modelMarkersCalls[monacoSpies.modelMarkersCalls.length - 1];
    expect(lastMarkers?.owner).toBe('txguard');
    expect(lastMarkers?.markers).toHaveLength(2);
    expect(lastMarkers?.markers[0]?.startLineNumber).toBe(4);
    expect(lastMarkers?.markers[1]?.startLineNumber).toBe(3);
    expect(lastMarkers?.markers[1]?.message).toContain('S(a)');

    expect(monacoSpies.decorationsSetCalls.length).toBeGreaterThan(0);
    const lastDecorations = monacoSpies.decorationsSetCalls.at(-1) as Array<{
      readonly options?: { readonly className?: string };
    }>;
    const decorationClasses = lastDecorations.map(
      (item) => item.options?.className ?? '',
    );
    expect(decorationClasses).toEqual([
      'txguard-line-active',
      'txguard-line-rejected',
    ]);
    for (const cls of decorationClasses) {
      expect(cls).not.toContain('/');
    }

    monacoSpies.addedActions[0]?.run();
    expect(onValidate).toHaveBeenCalledTimes(1);

    monacoSpies.emitUserInput('BEGIN\nCOMMIT');
    expect(onChangeSource).toHaveBeenCalledWith('BEGIN\nCOMMIT');

    // When activeLine matches rejection.line, paint only txguard-line-rejected without stacking.
    rerender(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)\nCOMMIT\nSAVE(z)'}
        activeLine={3}
        focusRequest={null}
        diagnostics={[]}
        rejection={{
          rule: 'R12',
          line: 3,
          code: 'ROLLBACK_TARGET_NOT_IN_SCOPE',
        }}
        rejectionTargetId="a"
        onChangeSource={onChangeSource}
        onValidate={onValidate}
      />,
    );
    const sameLineDecorations = monacoSpies.decorationsSetCalls.at(
      -1,
    ) as Array<{
      readonly options?: { readonly className?: string };
    }>;
    expect(
      sameLineDecorations.map((item) => item.options?.className ?? ''),
    ).toEqual(['txguard-line-rejected']);

    rerender(
      <SequenceEditor
        source={'BEGIN\nCOMMIT'}
        activeLine={null}
        focusRequest={{ line: 2, nonce: 1 }}
        diagnostics={[]}
        rejection={null}
        onChangeSource={onChangeSource}
        onValidate={onValidate}
      />,
    );
    expect(monacoSpies.markerControllerClose).toHaveBeenCalledWith(false);

    expect(monacoSpies.revealLineInCenter).toHaveBeenCalledWith(2);
    expect(monacoSpies.setPosition).toHaveBeenCalledWith({
      lineNumber: 2,
      column: 1,
    });
    expect(monacoSpies.focus).toHaveBeenCalledTimes(1);

    // Updating source alone without changing focusRequest must not steal focus
    // or re-clear already-empty Monaco markers and decorations.
    const markerCallsBeforeEdit = monacoSpies.modelMarkersCalls.length;
    const decorationCallsBeforeEdit = monacoSpies.decorationsSetCalls.length;
    const closeCallsBeforeEdit =
      monacoSpies.markerControllerClose.mock.calls.length;
    monacoSpies.model.pushStackElement.mockClear();
    rerender(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)\nCOMMIT'}
        activeLine={null}
        focusRequest={{ line: 2, nonce: 1 }}
        diagnostics={[]}
        rejection={null}
        onChangeSource={onChangeSource}
        onValidate={onValidate}
      />,
    );

    expect(monacoSpies.focus).toHaveBeenCalledTimes(1);
    expect(monacoSpies.model.getValue()).toBe('BEGIN\nSAVE(a)\nCOMMIT');
    expect(monacoSpies.model.pushStackElement).toHaveBeenCalledTimes(2);
    expect(onChangeSource).toHaveBeenCalledTimes(1);
    expect(monacoSpies.modelMarkersCalls).toHaveLength(markerCallsBeforeEdit);
    expect(monacoSpies.decorationsSetCalls).toHaveLength(
      decorationCallsBeforeEdit,
    );
    expect(monacoSpies.markerControllerClose).toHaveBeenCalledTimes(
      closeCallsBeforeEdit,
    );

    rerender(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)\nCOMMIT'}
        activeLine={null}
        focusRequest={{ line: 2, nonce: 2 }}
        diagnostics={[]}
        rejection={null}
        onChangeSource={onChangeSource}
        onValidate={onValidate}
      />,
    );

    expect(monacoSpies.focus).toHaveBeenCalledTimes(2);

    rerender(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)\nCOMMIT'}
        activeLine={null}
        focusRequest={{ line: 0, nonce: 3 }}
        diagnostics={[]}
        rejection={null}
        onChangeSource={onChangeSource}
        onValidate={onValidate}
      />,
    );
    expect(monacoSpies.revealLineInCenter).toHaveBeenLastCalledWith(1);

    rerender(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)\nCOMMIT'}
        activeLine={null}
        focusRequest={{ line: 999, nonce: 4 }}
        diagnostics={[]}
        rejection={null}
        onChangeSource={onChangeSource}
        onValidate={onValidate}
      />,
    );
    expect(monacoSpies.revealLineInCenter).toHaveBeenLastCalledWith(3);

    rerender(
      <SequenceEditor
        source={'BEGIN\nSAVE(a)\nCOMMIT'}
        activeLine={null}
        focusRequest={{ line: Number.NaN, nonce: 5 }}
        diagnostics={[]}
        rejection={null}
        onChangeSource={onChangeSource}
        onValidate={onValidate}
      />,
    );
    expect(monacoSpies.revealLineInCenter).toHaveBeenLastCalledWith(1);

    unmount();
    expect(monacoSpies.subscriptionDispose).toHaveBeenCalled();
    expect(monacoSpies.decorationsClear).toHaveBeenCalled();
    expect(monacoSpies.editorDispose).toHaveBeenCalled();
    expect(monacoSpies.modelDispose).toHaveBeenCalled();
  });

  it('falls back to accessible textarea when Monaco initialization throws', async () => {
    monacoSpies.setShouldThrowOnCreate(true);

    render(
      <SequenceEditor
        source="BEGIN"
        activeLine={null}
        focusRequest={null}
        diagnostics={[]}
        rejection={null}
        onChangeSource={vi.fn()}
        onValidate={vi.fn()}
      />,
    );

    const fallbackTextarea = await screen.findByRole('textbox', {
      name: /Transaction sequence editor/i,
    });
    expect(fallbackTextarea).toHaveValue('BEGIN');
  });
});

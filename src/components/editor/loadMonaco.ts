/**
 * Loads Monaco core editor API plus required editor contributions without unused language grammars or workers.
 */
export type MonacoApi = typeof import('monaco-editor/editor/editor.api.js');

export async function loadMonaco(): Promise<MonacoApi> {
  const [monacoApi] = await Promise.all([
    import('monaco-editor/editor/editor.api.js'),
    import('monaco-editor/editor/browser/coreCommands.js'),
    import('monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js'),
    import('monaco-editor/editor/contrib/clipboard/browser/clipboard.js'),
    import('monaco-editor/editor/contrib/hover/browser/hoverContribution.js'),
    import('monaco-editor/editor/contrib/lineSelection/browser/lineSelection.js'),
    import('monaco-editor/editor/contrib/toggleTabFocusMode/browser/toggleTabFocusMode.js'),
    import('monaco-editor/editor/contrib/wordOperations/browser/wordOperations.js'),
  ]);
  return monacoApi;
}

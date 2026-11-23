# `src/app/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T01` (minimal shell and mount smoke test) and `T10` (synchronized workspace integration; see [PLAN.md](../../docs/PLAN.md)).

## Purpose

This folder holds the root React workspace component and application-level integration tests for TxGuard Studio.
It wires together the editor, result summary, playback controls, transition trace, stack view, state diagram, and formal rule reference around one active run and one selected frame.
It does not implement formal automaton rules, which live in [engine/](../engine/ENGINE.md), or own playback timer state, which lives in [stores/](../stores/STORES.md).
AI agents strictly ignore `APP.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `APP.md` | EXISTING | Planning | Human-only folder guide. Explains the application workspace folder, its files, and its integration boundaries. |
| `App.tsx` | PLANNED | T01, T10 | Provides the initial shell in `T01` and connects all Studio panels in `T10`. |
| `App.test.tsx` | PLANNED | T01, T10 | Runs the mount smoke test in `T01` and end-to-end store and panel tests in `T10`. |

## Connections to outside folders

- **Receives input from:** Mounted by `main.tsx` in [src/](../SRC.md); loads example data from [data/](../data/DATA.md); reads run state and dispatches actions through [stores/](../stores/STORES.md); tested with setup and golden fixtures from [test/](../test/TEST.md).
- **Sends output or calls into:** Passes props and callbacks into feature panels inside [components/](../components/COMPONENTS.md) and uses visual tokens from [styles/](../styles/STYLES.md).
- **Boundary rules:** Render all run panels from the same selected frame. Display software errors separately from formal `REJECTED` verdicts. Dispose active playback timers when `App.tsx` unmounts.

## Workflow pseudocode (ASD-STE100)

```text
Load the decoded example catalogue from src/data/ at startup.
Handle any catalogue decode failure as a software error banner.
Subscribe to the single run result and selected frame in src/stores/.
Pass source, diagnostics, and actions to src/components/editor/ and src/components/results/.
Pass the selected frame snapshot and trace events to stack, trace, and diagram panels.
Stop active playback when the workspace component unmounts.
```

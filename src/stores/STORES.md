# `src/stores/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T07` (application-limit policy finalized under `D08`; see [PLAN.md](../../docs/PLAN.md) and [DECISIONS.md](../../docs/DECISIONS.md)).

## Purpose

This folder holds the single Zustand controller that owns editor text, approved application-limit checks, validation runs, the authoritative transition trace, the selected playback frame index, and the single playback timer.
It keeps one source of truth for the active run so every UI panel reads the exact same frame.
It does not implement DPDA transitions, which belong in [engine/](../engine/ENGINE.md), or render markup, which belongs in [components/](../components/COMPONENTS.md).
AI agents strictly ignore `STORES.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `STORES.md` | EXISTING | Planning | Human-only folder guide. Explains the store folder, single-trace ownership, and playback timer rules. |
| `simulationStore.ts` | PLANNED | T07 | Defines store state, edit and validation actions, frame and statement navigation, and timer cleanup. |
| `simulationStore.test.ts` | PLANNED | T07 | Tests frame seek, next statement across `ε` moves, invalidation on edit, and timer cleanup. |

## Connections to outside folders

- **Receives input from:** Receives user edits, example selections, validate triggers, seek targets, and playback commands from [app/](../app/APP.md) and [components/](../components/COMPONENTS.md).
- **Sends output or calls into:** Calls `tokenize` and `validate` through `index.ts` in [engine/](../engine/ENGINE.md) and exposes derived snapshots and actions to [app/](../app/APP.md) and [components/](../components/COMPONENTS.md).
- **Boundary rules:** Keep one authoritative result and event list. Stop active playback and clear stale diagnostics or results immediately when source text changes or an example loads. Keep timer handles outside immutable trace data and distinguish application-limit messages from formal `REJECTED` verdicts.

## Workflow pseudocode (ASD-STE100)

```text
Store source text, run status, event list, selected frame index, and timer state.
When source changes or a sample loads, stop the timer and clear prior run results.
When validate runs, check approved application limits before calling tokenize in src/engine/.
If tokenize returns diagnostics, store input errors without running validate.
If tokenize succeeds, call validate, store the ValidationResult, and select frame 0.
On step, next statement, previous, reset, or seek, update the bounded frame index.
On play, advance frames with one timer until pause, final frame, edit, or unmount.
```

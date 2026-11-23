# `src/components/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T06` to `T10` across feature subfolders (see [PLAN.md](../../docs/PLAN.md)).

## Purpose

This folder holds all React UI feature folders and the used shadcn/ui primitives for TxGuard Studio.
Each subfolder renders one focused workspace view from the single selected playback frame and sends user actions upward.
Components inside `src/components/` never evaluate automaton transitions directly or hold independent run state.

## Subfolders

| Subfolder | Guide | Owner tasks | Role |
|---|---|---|---|
| `editor/` | [editor/README.md](editor/README.md) | T06 | Holds the Monaco editor, sample selector, line highlights, and notation help. |
| `results/` | [results/README.md](results/README.md) | T06 | Holds the verdict summary panel for outcomes, open counts, and errors. |
| `trace/` | [trace/README.md](trace/README.md) | T07, T08 | Holds playback navigation buttons and the selectable transition-event list. |
| `stack/` | [stack/README.md](stack/README.md) | T08 | Holds the bottom-to-top stack visualization and snapshot animation. |
| `diagram/` | [diagram/README.md](diagram/README.md) | T09 | Holds the React Flow automaton graph and 15-case formal rule table. |
| `ui/` | [ui/README.md](ui/README.md) | T10 (and T06 to T09 as callers) | Holds only the shadcn/ui accessible base primitives imported by Studio panels. |

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `README.md` | EXISTING | Planning | Explains the `src/components/` folder hierarchy, shared frame rule, and subfolder links. |

## Connections to outside folders

- **Receives input from:** Wired and rendered by [app/](../app/README.md) using run state and callbacks from [stores/](../stores/README.md), curated samples from [data/](../data/README.md) (for `editor/`), readonly types from [engine/](../engine/README.md), and theme rules from [styles/](../styles/README.md).
- **Sends output or calls into:** Sends user edit, sample load, validate, seek, and playback commands to [stores/](../stores/README.md) through callbacks passed from [app/](../app/README.md).
- **Boundary rules:** Read every view configuration from one selected frame. Keep formal rules in [engine/](../engine/README.md) and timer state in [stores/](../stores/README.md). Render all user sequence input as plain text, never executable markup.

## Workflow pseudocode (ASD-STE100)

```text
Receive the selected frame snapshot, overall run outcome, and callbacks from src/app/.
Render each feature panel from that shared frame without mutating engine data.
Reuse accessible base controls from src/components/ui/.
Forward user edits, seeks, and playback commands to src/stores/ via callbacks.
Keep every panel synchronized on frame changes and cleared on source edits.
```

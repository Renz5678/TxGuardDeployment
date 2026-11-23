# `src/components/trace/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T07` (`PlaybackControls.tsx`) and `T08` (`TransitionTrace.tsx`; see [PLAN.md](../../../docs/PLAN.md)).

## Purpose

This folder holds the playback transport buttons and the inspectable transition-event history panel.
Users step by transition, step by statement across `ε` moves, step back, reset, toggle play, or click any recorded event row to jump to its exact frame.
It does not own playback timers, which live in [stores/](../../stores/STORES.md), or construct transition records, which live in [engine/](../../engine/ENGINE.md).
AI agents strictly ignore `TRACE.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `TRACE.md` | EXISTING | Planning | Human-only folder guide. Explains the trace folder, disjoint `T07` and `T08` file ownership, and synchronization role. |
| `PlaybackControls.tsx` | PLANNED | T07 | Renders frame counter and accessible controls for reset, previous, next transition, next statement, and play. |
| `PlaybackControls.test.tsx` | PLANNED | T07 | Verifies boundary disabled states, button actions, and playback mode toggling with deterministic timers. |
| `TransitionTrace.tsx` | PLANNED | T08 | Renders every recorded input and `ε` transition row and triggers seek on activation. |
| `TransitionTrace.test.tsx` | PLANNED | T08 | Verifies `ε` row visibility, active frame selection, and keyboard activation on rows. |

## Connections to outside folders

- **Receives input from:** Receives the immutable event list, selected frame index, playback active flag, and action callbacks from [app/](../../app/APP.md) and [stores/](../../stores/STORES.md); uses readonly `TransitionEvent` types from [engine/](../../engine/ENGINE.md) and primitives from [ui/](../ui/UI.md).
- **Sends output or calls into:** Calls playback and seek actions in [stores/](../../stores/STORES.md), which synchronize [stack/](../stack/STACK.md), [diagram/](../diagram/DIAGRAM.md), and [editor/](../editor/EDITOR.md) line highlights.
- **Boundary rules:** Keep every forced `ε` move visible and selectable. Keep every control and trace row reachable by keyboard. Respect disjoint task ownership between `T07` and `T08`.

## Workflow pseudocode (ASD-STE100)

```text
Render frame position as frame k of N in PlaybackControls.tsx.
Disable navigation controls at frame 0 or final frame boundaries as appropriate.
Send step, next-statement, previous, reset, and play actions to src/stores/.
Render one row in TransitionTrace.tsx for each TransitionEvent including ε moves.
Highlight the row matching frame index minus one when frame k is above 0.
Call the seek callback with step index when the user activates a row.
```

# `src/components/stack/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T08` (see [PLAN.md](../../../docs/PLAN.md)).

## Purpose

This folder holds the visual stack panel showing symbols bottom-to-top from `Z₀` on the left to the active top symbol on the right.
It animates push, pop, and retained-target states from snapshots and provides a plain-text explanation of the selected change.
It does not modify stack arrays, which belong in [engine/](../../engine/ENGINE.md).
AI agents strictly ignore `STACK.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `STACK.md` | EXISTING | Planning | Human-only folder guide. Explains the stack view folder, symbol order, reduced-motion rule, and snapshots. |
| `StackView.tsx` | PLANNED | T08 | Renders bottom-to-top symbols, marks the top symbol, animates changes, and writes text explanations. |
| `StackView.test.tsx` | PLANNED | T08 | Tests initial stack, push, pop, retained savepoint, partial rejection, and reduced-motion behavior. |

## Connections to outside folders

- **Receives input from:** Receives the current snapshot, prior snapshot, and active event context from [app/](../../app/APP.md) and [stores/](../../stores/STORES.md); uses readonly stack symbol types from [engine/](../../engine/ENGINE.md) and layout primitives from [ui/](../ui/UI.md).
- **Sends output or calls into:** Read-only presentation folder; sends no mutations or callbacks outside `src/components/stack/`.
- **Boundary rules:** Display stack symbols strictly bottom-to-top with `Z₀` anchored first and the active top labeled clearly. Derive Motion animations solely from before and after snapshots. Respect `prefers-reduced-motion` and keep the text explanation readable without motion.

## Workflow pseudocode (ASD-STE100)

```text
Receive the selected frame stack and previous frame stack from src/app/.
Render symbols in order from bottom Z₀ to the marked top symbol.
Compare the current and prior snapshots to determine pushed or popped items.
Animate stack changes with Motion only when reduced motion is inactive.
Display a clear plain-text summary of the current stack top and rule action.
```

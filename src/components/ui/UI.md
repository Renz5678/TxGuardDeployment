# `src/components/ui/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T10` (and feature tasks `T06` to `T09` only for primitives with an active caller, coordinated through Lead or Vice Orchestrator; see [PLAN.md](../../../docs/PLAN.md)).

## Purpose

This folder holds only the shadcn/ui accessible base primitives that TxGuard Studio components actually import.
It keeps button, badge, card, select, table, or alert primitives reusable and accessible across panels without importing unused template components.
It does not hold domain state, automaton logic, or feature-specific views.
AI agents strictly ignore `UI.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `UI.md` | EXISTING | Planning | Human-only folder guide. Explains the `src/components/ui/` folder rule and strict primitive-only scope. |
| Used shadcn primitive `.tsx` files | PLANNED | T06 to T10 | Provide accessible low-level UI primitives strictly as needed by active callers. |

## Connections to outside folders

- **Receives input from:** Styled by tokens and Tailwind classes from [styles/](../../styles/STYLES.md).
- **Sends output or calls into:** Imported by [app/](../../app/APP.md), [editor/](../editor/EDITOR.md), [results/](../results/RESULTS.md), [trace/](../trace/TRACE.md), [stack/](../stack/STACK.md), and [diagram/](../diagram/DIAGRAM.md).
- **Boundary rules:** Add a primitive only when an active component imports it. Update UI.md through Lead or Vice Orchestrator only when explicitly instructed or during an authorized documentation sync. Never import [engine/](../../engine/ENGINE.md), [stores/](../../stores/STORES.md), [data/](../../data/DATA.md), or sibling feature folders here.

## Workflow pseudocode (ASD-STE100)

```text
Identify an accessible primitive required by a feature component in src/components/.
Add only that primitive file inside src/components/ui/ after coordinator alignment.
Apply accessible attributes, keyboard behavior, and tokens from src/styles/.
Export the primitive for direct import by feature panels without domain coupling.
```

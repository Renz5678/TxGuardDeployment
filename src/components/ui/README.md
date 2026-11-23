# `src/components/ui/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T10` (and feature tasks `T06` to `T09` only for primitives with an active caller, coordinated through Lead or Vice Orchestrator; see [PLAN.md](../../../docs/PLAN.md)).

## Purpose

This folder holds only the shadcn/ui accessible base primitives that TxGuard Studio components actually import.
It keeps button, badge, card, select, table, or alert primitives reusable and accessible across panels without importing unused template components.
It does not hold domain state, automaton logic, or feature-specific views.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `README.md` | EXISTING | Planning | Explains the `src/components/ui/` folder rule and strict primitive-only scope. |
| Used shadcn primitive `.tsx` files | PLANNED | T06 to T10 | Provide accessible low-level UI primitives strictly as needed by active callers. |

## Connections to outside folders

- **Receives input from:** Styled by tokens and Tailwind classes from [styles/](../../styles/README.md).
- **Sends output or calls into:** Imported by [app/](../../app/README.md), [editor/](../editor/README.md), [results/](../results/README.md), [trace/](../trace/README.md), [stack/](../stack/README.md), and [diagram/](../diagram/README.md).
- **Boundary rules:** Add a primitive only when an active component imports it. Update this file's table through Lead or Vice Orchestrator when a primitive file is added. Never import [engine/](../../engine/README.md), [stores/](../../stores/README.md), [data/](../../data/README.md), or sibling feature folders here.

## Workflow pseudocode (ASD-STE100)

```text
Identify an accessible primitive required by a feature component in src/components/.
Add only that primitive file inside src/components/ui/ after coordinator alignment.
Apply accessible attributes, keyboard behavior, and tokens from src/styles/.
Export the primitive for direct import by feature panels without domain coupling.
```

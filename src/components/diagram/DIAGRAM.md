# `src/components/diagram/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T09` (identifier expansion gated on `D06`; see [PLAN.md](../../../docs/PLAN.md) and [DECISIONS.md](../../../docs/DECISIONS.md)).

## Purpose

This folder holds the interactive React Flow DPDA state diagram and the complete accessible formal rule table covering all 15 labeled cases (`R1` to `R14`, including `R2a` and `R2b`).
It highlights the active automaton state, active rule edge, concrete search target identifier, and the `R14` absorbing trap.
It does not execute transitions, which belong in [engine/](../../engine/ENGINE.md).
AI agents strictly ignore `DIAGRAM.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `DIAGRAM.md` | EXISTING | Planning | Human-only folder guide. Explains the diagram folder, formal rule parity requirement, and accessible table. |
| `StateDiagram.tsx` | PLANNED | T09 | Renders the React Flow state graph with active state, rule highlight, concrete target, and `R14`. |
| `StateDiagram.test.tsx` | PLANNED | T09 | Tests rule metadata, concrete target labels, `qreject` highlights, and initial accepting state. |
| `FormalRules.tsx` | PLANNED | T09 | Renders the keyboard-accessible 15-case transition table and septuple summary. |
| `FormalRules.test.tsx` | PLANNED | T09 | Tests all 15 rule rows, symbol definitions, and keyboard table navigation. |

## Connections to outside folders

- **Receives input from:** Receives selected state, active rule ID, and concrete target identifier from [app/](../../app/APP.md) and [stores/](../../stores/STORES.md); reads finite identifiers and readonly types from [engine/](../../engine/ENGINE.md); uses base controls from [ui/](../ui/UI.md). Follows formal definitions in [TxGuard_Studio_Source_of_Truth_Audited.md](../../../TxGuard_Studio_Source_of_Truth_Audited.md) §3.2.
- **Sends output or calls into:** Read-only presentation folder; sends no mutations outside `src/components/diagram/`.
- **Boundary rules:** Every displayed rule and edge label must match [TxGuard_Studio_Source_of_Truth_Audited.md](../../../TxGuard_Studio_Source_of_Truth_Audited.md) §3.2. Keep `R14` visible in both views. When grouping `qRB(x)` or `qRL(x)` visually, display the concrete active identifier `x` and keep every exact rule ID in `FormalRules.tsx`.

## Workflow pseudocode (ASD-STE100)

```text
Read the approved finite identifier set and rule metadata from src/engine/.
Build diagram nodes for q₀, search families qRB(x) and qRL(x), and qreject.
Build edges for all 15 transition cases including the R14 absorbing loop.
Highlight the active state, active edge, and concrete target identifier from the selected frame.
Render the complete 15-case rule table in FormalRules.tsx for keyboard and screen-reader access.
```

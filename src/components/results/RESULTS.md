# `src/components/results/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T06` (see [PLAN.md](../../../docs/PLAN.md)).

## Purpose

This folder holds the run verdict and feedback panel for TxGuard Studio.
It displays unvalidated state, accepted closed status, accepted open scopes (with counts of open transaction boundaries `B` and savepoints `S(x)`), rejected status (with rejecting rule, physical line, reason, and final stack), `INPUT ERROR`, `APPLICATION LIMIT`, and `SOFTWARE ERROR`.
It does not compute DPDA verdicts, which belong in [engine/](../../engine/ENGINE.md).
AI agents strictly ignore `RESULTS.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `RESULTS.md` | EXISTING | Planning | Human-only folder guide. Explains the result panel folder, required status variants, and separation rules. |
| `ResultPanel.tsx` | PLANNED | T06 | Renders the authoritative outcome, diagnostic details, open-scope counts, and line-focus triggers. |
| `ResultPanel.test.tsx` | PLANNED | T06 | Verifies all outcome displays, open-scope counts, diagnostic focus actions, and error separation. |

## Connections to outside folders

- **Receives input from:** Receives the authoritative run outcome, diagnostics, limit or software error messages, and line-focus callback from [app/](../../app/APP.md) and [stores/](../../stores/STORES.md); uses readonly types from [engine/](../../engine/ENGINE.md) and base primitives from [ui/](../ui/UI.md).
- **Sends output or calls into:** Triggers diagnostic physical-line focus toward [editor/](../editor/EDITOR.md) through callbacks wired in [app/](../../app/APP.md).
- **Boundary rules:** Label the overall run verdict separately from the current playback frame state. Treat `OPEN_SCOPES` as an accepted outcome with informational counts. Never turn `INPUT ERROR`, `APPLICATION LIMIT`, or `SOFTWARE ERROR` into a formal `REJECTED` verdict.

## Workflow pseudocode (ASD-STE100)

```text
Read the current validation status from props or src/stores/ selectors.
Display an unvalidated prompt before a run completes or after an edit clears prior results.
When parse diagnostics exist, render each physical line error and allow focus jump to editor/.
When accepted, show CLOSED or OPEN_SCOPES with exact open transaction and savepoint counts.
When rejected, display the rejecting rule ID, physical line, reason, and final stack.
Render application-limit and internal software failures in clearly separated error banners.
```

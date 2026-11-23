# `brain/`

Status: `ACTIVE (operational checkpoints)`
Owner tasks: `Lead or Vice Orchestrator` (workhorses read only; see [PLAN.md](../docs/PLAN.md)).

## Purpose

This folder holds the two operational state files for the current phase of TxGuard Studio.
It holds only the current phase checklist and the latest verified checkpoint.
It does not hold the full roadmap, detailed module contracts, or decision records, which live in [docs/](../docs/DOCS.md).
AI agents strictly ignore `BRAIN.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `BRAIN.md` | EXISTING | Planning | Human-only folder guide. Explains the `brain/` folder rules, file limits, and startup order. |
| `PHASE.md` | EXISTING | Lead or Vice | Lists only the active phase, completed steps, and exit checklist. |
| `TRACKER.md` | EXISTING | Lead or Vice | Records the current phase, last verified action, next authorized action, and blockers within 200 lines and 400 words. |

## Connections to outside folders

- **Receives input from:** Verified progress, exit criteria, and decision status from [PLAN.md](../docs/PLAN.md), [DECISIONS.md](../docs/DECISIONS.md), and [VERIFICATION.md](../docs/VERIFICATION.md).
- **Sends output or calls into:** Read at session startup by humans and agents following [AGENTS.md](../AGENTS.md) before reading tasks in [PLAN.md](../docs/PLAN.md). Never imported by [src/](../src/SRC.md) or [e2e/](../e2e/E2E.md).
- **Boundary rules:** Only the Lead or Vice Orchestrator edits `PHASE.md` or `TRACKER.md` after checking evidence. Keep `TRACKER.md` at 200 lines or fewer and 400 words or fewer. Do not read `brain/history.md` during ordinary startup.

## Workflow pseudocode (ASD-STE100)

```text
Read TRACKER.md to find the active phase and authorization state.
Read PHASE.md to inspect the current exit checklist.
Open docs/PLAN.md to read the assigned task contract.
Do not let workhorses edit files inside brain/.
After the Lead or Vice checks task evidence, update TRACKER.md concisely.
When every exit item passes, replace PHASE.md with the next phase checklist.
```

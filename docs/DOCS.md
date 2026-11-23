# `docs/`

Status: `ACTIVE (P0 planning complete; folder scaffold and human guides added under D12; code implementation awaiting authorization)`
Owner tasks: `Planning` (`D01` to `D12`) and `T11` (`USER_GUIDE.md` and `PRESENTATION_NOTES.md` via Lead integration; see [PLAN.md](PLAN.md)).

## Purpose

This folder holds all durable engineering, architecture, requirement, decision, workflow, glossary, verification, and debugging specifications for TxGuard Studio.
It is the single planning source for developers and agents picking up `T01` to `T11`.
It does not hold live operational checkpoints, which belong in [brain/](../brain/BRAIN.md), or runtime source code, which belongs in [src/](../src/SRC.md).
This file (`DOCS.md`) is a human-only folder guide that AI agents ignore unless explicitly instructed.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `DOCS.md` | EXISTING | Planning | Human-only folder guide explaining `docs/`, its files, its connections, and its workflow. |
| `README.md` | EXISTING | Planning | Provides the concise documentation reading order, scope, and writing standard. |
| `PLAN.md` | EXISTING | Planning | Defines major phases `P0` to `P5`, tasks `T01` to `T11`, dependencies, and completion contracts. |
| `REQUIREMENTS.md` | EXISTING | Planning | Maps formal model rules and functional and quality requirements to tasks and tests. |
| `ARCHITECTURE.md` | EXISTING | Planning | Defines component dependency direction, public engine contracts, playback flow, and trade-offs. |
| `MODULES.md` | EXISTING | Planning | Defines the planned directory tree, per-file ownership, and draft pseudocode contracts. |
| `DECISIONS.md` | EXISTING | Planning | Records approved choices `D01` to `D05` and `D12`, plus pending approvals `D06` to `D11`. |
| `VERIFICATION.md` | EXISTING | Planning | Defines direct rule coverage, corpus rules, release gates, and `M1` and `M2` audit plans. |
| `WORKFLOW.md` | EXISTING | Planning | Defines model routing, workhorse dispatch checklist, skill checks, and brain rules. |
| `GLOSSARY.md` | EXISTING | Planning | Defines exact domain terms for specifications, tests, code comments, and presentations. |
| `DEBUGGING.md` | EXISTING | Planning | Defines the defect reproduction workflow and anticipated technical risk checks. |
| `USER_GUIDE.md` | PLANNED | T11 (Lead) | Provides verified install, build, and user walkthrough instructions after `T10` integration. |
| `PRESENTATION_NOTES.md` | PLANNED | T11 (Lead) | Provides the classroom demonstration script covering `G08`, `G06`, `G12`, and `G15`. |

## Connections to outside folders

- **Receives input from:** Translates the formal specification in [TxGuard_Studio_Source_of_Truth_Audited.md](../TxGuard_Studio_Source_of_Truth_Audited.md) and explicit user decisions recorded in [DECISIONS.md](DECISIONS.md).
- **Sends output or calls into:** Governs operational status in [brain/](../brain/BRAIN.md), discussion briefs in [output/](../output/OUTPUT.md), application architecture in [src/](../src/SRC.md), and release tests in [e2e/](../e2e/E2E.md).
- **Boundary rules:** Never treat `docs/` as runtime imports in application code. Keep one source of truth for each fact. Update `DOCS.md` and other uppercase folder guides only on explicit user instruction or during an authorized documentation sync.

## Workflow pseudocode (ASD-STE100)

```text
Read TxGuard_Studio_Source_of_Truth_Audited.md before changing any formal requirement.
Record user approvals and pending choices in DECISIONS.md before dispatching dependent work.
Define file ownership and contracts in MODULES.md and task gates in PLAN.md.
Expose only verified live state to brain/TRACKER.md and brain/PHASE.md.
Supply T01 to T11 specifications for src/ and e2e/ without mixing runtime code into docs/.
Record audit findings and command evidence in VERIFICATION.md and DEBUGGING.md.
Update DOCS.md only when explicitly instructed or during an authorized documentation sync.
```

# `docs/`

Status: `ACTIVE (P0 planning complete; folder scaffold added under D12; code implementation awaiting authorization)`
Owner tasks: `Planning` (`D01` to `D12`) and `T11` (`USER_GUIDE.md` and `PRESENTATION_NOTES.md` via Lead integration; see [PLAN.md](PLAN.md)).

## Purpose

This folder holds all durable engineering, architecture, requirement, decision, workflow, glossary, verification, and debugging specifications for TxGuard Studio.
It is the single planning source for developers and agents picking up `T01` to `T11`.
It does not hold live operational checkpoints, which belong in [brain/](../brain/README.md), or runtime source code, which belongs in [src/](../src/README.md).

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `README.md` | EXISTING | Planning | Explains the `docs/` folder, document reading order, scope, and writing standard. |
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
- **Sends output or calls into:** Governs operational status in [brain/](../brain/README.md), discussion briefs in [output/](../output/README.md), application architecture in [src/](../src/README.md), and release tests in [e2e/](../e2e/README.md).
- **Boundary rules:** Never treat `docs/` as runtime imports in application code. Keep one source of truth for each fact. Update affected contracts and [AGENTS.md](../AGENTS.md) rules only through approved decisions or verified implementation changes.

## Workflow pseudocode (ASD-STE100)

```text
Read TxGuard_Studio_Source_of_Truth_Audited.md before changing any formal requirement.
Record user approvals and pending choices in DECISIONS.md before dispatching dependent work.
Define file ownership and contracts in MODULES.md and task gates in PLAN.md.
Expose only verified live state to brain/TRACKER.md and brain/PHASE.md.
Supply T01 to T11 specifications for src/ and e2e/ without mixing runtime code into docs/.
Record audit findings and command evidence in VERIFICATION.md and DEBUGGING.md.
```

## Reading order

Prepared on 23 November 2026. Status is a proposed engineering plan with the folder scaffold and per-folder guides approved under `D12`. Application code implementation and dependency installation remain awaiting authorization.

TxGuard Studio will let a learner enter abstract transaction commands and inspect a deterministic pushdown automaton. The learner can see the active rule, source line, state, and stack at every transition.

| Document | Read it when you need to |
|---|---|
| [PLAN.md](PLAN.md) | Follow the major phases, task dependencies, and completion gates. |
| [REQUIREMENTS.md](REQUIREMENTS.md) | Check source references and testable requirements. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Understand boundaries, state ownership, data flow, and technology trade-offs. |
| [MODULES.md](MODULES.md) | Find the proposed file layout, interfaces, and per-file pseudocode. |
| [DECISIONS.md](DECISIONS.md) | Find approved choices and questions that require user approval. |
| [VERIFICATION.md](VERIFICATION.md) | Check rule coverage, release evidence, and the two audit stages. |
| [WORKFLOW.md](WORKFLOW.md) | Dispatch a workhorse or update a phase checkpoint. |
| [GLOSSARY.md](GLOSSARY.md) | Check the meaning of a domain term. |
| [DEBUGGING.md](DEBUGGING.md) | Diagnose a defect or record a verified lesson. |

The current operational checkpoint is in [TRACKER.md](../brain/TRACKER.md). The current phase checklist is in [PHASE.md](../brain/PHASE.md). Planned source files listed across `docs/` require implementation authorization before creation.

## Source and scope

The baseline is [TxGuard Studio Source of Truth, audited v1.0.1](../TxGuard_Studio_Source_of_Truth_Audited.md). Its rules and fixtures govern the Studio plan. The [group brief](../output/pdf/TxGuard_Studio_Group_Planning_Brief.pdf) is a short explanation for discussion. The decision register records its proposal-version warning.

The first release is a static frontend. It validates abstract control sequences in memory. SQL execution, database access, accounts, remote AI, shared editing, trace export, and a general PDA designer are outside its approved scope.

The final handoff will include installation instructions, a user guide, rule and architecture references, test evidence, and a presenter guide. Task `T11` supplies the operational instructions after the commands and build have been verified.

## Documentation standard

Use ASD-STE100 controlled language as the writing target. Use short sentences, consistent terms, and one instruction per step. Preserve mathematical notation and technical identifiers. Review prose manually. This package does not claim certified ASD-STE100 compliance.

Update a module contract and its folder `README.md` when approved implementation changes it. Link verification claims to a command result, reviewed artifact, or recorded manual check. A plan or screenshot alone cannot establish formal correctness.

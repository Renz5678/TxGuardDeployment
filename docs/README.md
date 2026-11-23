# TxGuard Studio documentation

Prepared on 23 November 2026. Status is a proposed engineering plan. The project has planning documents and a group PDF. Application scaffolding and implementation are awaiting authorization.

TxGuard Studio will let a learner enter abstract transaction commands and inspect a deterministic pushdown automaton. The learner can see the active rule, source line, state, and stack at every transition.

## Reading order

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

The current operational checkpoint is in [TRACKER.md](../brain/TRACKER.md). The current phase checklist is in [PHASE.md](../brain/PHASE.md). Future source files in this package are marked PLANNED. Their names and contracts require approval with the plan.

## Source and scope

The baseline is [TxGuard Studio Source of Truth, audited v1.0.1](../TxGuard_Studio_Source_of_Truth_Audited.md). Its rules and fixtures govern the Studio plan. The [group brief](../output/pdf/TxGuard_Studio_Group_Planning_Brief.pdf) is a short explanation for discussion. The decision register records its proposal-version warning.

The first release is a static frontend. It validates abstract control sequences in memory. SQL execution, database access, accounts, remote AI, shared editing, trace export, and a general PDA designer are outside its approved scope.

The final handoff will include installation instructions, a user guide, rule and architecture references, test evidence, and a presenter guide. Task T11 supplies the operational instructions after the commands and build have been verified.

## Documentation standard

Use ASD-STE100 controlled language as the writing target. Use short sentences, consistent terms, and one instruction per step. Preserve mathematical notation and technical identifiers. Review prose manually. This package does not claim certified ASD-STE100 compliance.

Update a module contract when approved implementation changes it. Link verification claims to a command result, reviewed artifact, or recorded manual check. A plan or screenshot alone cannot establish formal correctness.

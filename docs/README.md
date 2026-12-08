# TxGuard Studio documentation

Updated on 25 November 2026. Balanced decisions `D01`–`D13` (retiring `D05` Effect adoption and `D12` uppercase folder guides) and Phase `P1` (`T01` scaffold, Docker setup, package installation, and shared contracts) are approved. Downstream tasks follow the per-task dependency gates in [FOR-DEVS.md](../FOR-DEVS.md).

TxGuard Studio lets a learner enter abstract transaction commands and inspect a deterministic pushdown automaton. The learner can see the active rule, physical source line, state, and stack at every transition.

## Reading order

| Document | Read it when you need to |
|---|---|
| [FOR-DEVS.md](../FOR-DEVS.md) | Check team roles (`Dev A`–`Dev D`), per-task dependency gates, and run-once setup. |
| [PLAN.md](PLAN.md) | Follow phases, task contracts (`T01`–`T11b`), and acceptance criteria. |
| [REQUIREMENTS.md](REQUIREMENTS.md) | Check formal requirements (`F01`–`F13`, `Q01`–`Q10`) and source references. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Understand boundaries, state ownership, data flow, and technology choices. |
| [MODULES.md](MODULES.md) | Find the file layout, interfaces, and per-file pseudocode. |
| [DECISIONS.md](DECISIONS.md) | Find approved choices (`D01`–`D13`) and the `D09` conformance note. |
| [VERIFICATION.md](VERIFICATION.md) | Check rule coverage, release checks, and `M1`/`M2` Neon milestone audits. |
| [WORKFLOW.md](WORKFLOW.md) | Check model routing (`Neon`/`Hydrogen`), coding skills, and PR commit rules. |
| [GLOSSARY.md](GLOSSARY.md) | Check exact domain term definitions. |
| [DEBUGGING.md](DEBUGGING.md) | Diagnose a defect or review anticipated risks. |
| [SUPABASE_PLAN.md](SUPABASE_PLAN.md) | Follow phases (`S01`–`S06`) and verification gates for the optional Supabase demo (`D14`). |
| [SUPABASE_GUIDE.md](SUPABASE_GUIDE.md) | Set up, run, and troubleshoot the optional Supabase PostgreSQL live transaction guard (`D14`). |

The live checkpoint is in [TRACKER.md](../brain/TRACKER.md). The current active focus checklist is in [PHASE.md](../brain/PHASE.md). This directory, [FOR-DEVS.md](../FOR-DEVS.md), and planned root `README.md` form the single documentation set.

## Source and scope

The baseline is [TxGuard Studio Source of Truth, audited v1.0.1](../TxGuard_Studio_Source_of_Truth_Audited.md). Its rules and fixtures govern TxGuard Studio implementation. The [group brief](../output/pdf/TxGuard_Studio_Group_Planning_Brief.pdf) is an older discussion summary; [DECISIONS.md](DECISIONS.md) records the `D09` instructor conformance reminder.

The first release is a static frontend. It validates abstract control sequences in memory. SQL execution, database access, accounts, remote AI, shared editing, trace export, and a general PDA designer are outside its scope.

Task `T11` (`T11a` + `T11b`) delivers `docs/USER_GUIDE.md`, `docs/PRESENTATION_NOTES.md`, and root `README.md` from verified behavior.

## Documentation standard

Use ASD-STE100 controlled English. Use short sentences, active verbs, consistent terms, and one instruction per step. Keep mathematical notation and technical identifiers exact. Link every verification claim to a command result, reviewed PR, or recorded manual check.

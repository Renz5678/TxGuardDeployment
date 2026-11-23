# TxGuard Studio agent instructions

## Start here

1. Read `brain/TRACKER.md` for the last verified action and the authorization state.
2. Read `brain/PHASE.md` for the current phase and its exit checklist.
3. Read the task in `docs/PLAN.md` and its linked requirements and contracts.
4. Read `TxGuard_Studio_Source_of_Truth_Audited.md` before a formal engine change.

Do not read `brain/history.md` during ordinary startup. Read historical records only to investigate a regression or version-specific decision that current documents and Git references cannot resolve.

## Authority

The user approves product requirements, architecture, technology, and scope changes. Record options, trade-offs, recommendations, status, and an explicit approval reference in `docs/DECISIONS.md`. Agents cannot turn a recommendation or silence into approval.

Preserve the audited source. Report contradictions. Reconcile proposal conflicts before claiming academic conformance. The current authorization covers planning documents only. Application code, dependency installation, Git initialization, and remote changes require the applicable authorization.

## Workhorse rules

Before coding, read and activate UB-mode, Ponytail Ultra, TypeScript best practices, and effect-ts in the execution environment. Verify actual model and skill availability. Report a missing skill before dependent coding. Use the locations and dispatch checklist in `docs/WORKFLOW.md`.

For each new code file, write a short file comment with pseudocode before implementation. Use ASD-STE100 controlled English for explanatory comments. Use short imperative sentences and exact technical identifiers. After verification, retain only comments that explain an important invariant, ordering constraint, or reason. Keep code readable with descriptive names and direct control flow.

Apply Type System Discipline before TypeScript best practices. Validate external data once at its boundary. Use discriminated unions and exhaustive branches. Keep the automaton pure. Correctness, approved requirements, accessibility, and mandatory tests take priority over simplification.

## Effect guidance

The approved plan uses the Effect TypeScript library at external-data boundaries. Before writing Effect code, read `node_modules/effect/AGENTS.md` completely. Follow its links when required. Search `node_modules/effect/src` for APIs that the guide does not cover. If the installed package lacks the guide, report the mismatch and obtain compatible guidance before dependent work.

## Ownership and checkpoints

Work within the assigned file ownership. Use isolated branches or worktrees when available. Report conflicts to the Vice Orchestrator. Workhorses must not modify central planning documents or merge conflicting changes independently.

Only the Lead or Vice Orchestrator updates the brain files after checking evidence. Keep `brain/TRACKER.md` at 200 lines or fewer and 400 words or fewer. Replace stale detail with a concise checkpoint. `brain/PHASE.md` contains only the current phase. Keep the complete roadmap in `docs/PLAN.md`.

Use the engine and release audit gates in `docs/VERIFICATION.md`. Retain teammate approval. Record actual reviewer identities. Every audit must identify unnecessary workflow or abstraction.

## Agent skills

Use ask-matt to select a planning flow. Use the local task headings in `docs/PLAN.md` as the custom issue tracker. These headings remain proposals until approved. `docs/WORKFLOW.md` records the adaptation from setup, to-spec, and to-tickets. Use `docs/GLOSSARY.md` for domain terms and `docs/DECISIONS.md` for decisions. Keep one source for each fact.

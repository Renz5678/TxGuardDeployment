# TxGuard Studio agent instructions

## Start here

1. Read `brain/TRACKER.md` for the last verified action and the authorization state.
2. Read `brain/PHASE.md` for the current phase and its exit checklist.
3. Read the task in `docs/PLAN.md` and its linked requirements and contracts.
4. Read `TxGuard_Studio_Source_of_Truth_Audited.md` before a formal engine change.
5. Read `FOR-DEVS.md` before starting or continuing a delegated task to verify its developer assignment and upstream dependencies.

Do not read `brain/history.md` during ordinary startup. Read historical records only to investigate a regression or version-specific decision that current documents and Git references cannot resolve.

Strictly ignore all per-folder `<FOLDER_NAME_UPPERCASE>.md` human guides (each folder's own basename in capital letters, such as `TXGUARD.md`, `brain/BRAIN.md`, `docs/DOCS.md`, `src/SRC.md`, `src/engine/ENGINE.md`, and `e2e/E2E.md`) unless the user explicitly instructs you to read, update, or verify them. Do not open, search inside, or load them during ordinary startup, exploration, planning, coding, or review.

## Authority

The user approves product requirements, architecture, technology, and scope changes. Record options, trade-offs, recommendations, status, and an explicit approval reference in `docs/DECISIONS.md`. Agents cannot turn a recommendation or silence into approval.

Preserve the audited source. Report contradictions. Reconcile proposal conflicts before claiming academic conformance. The current authorization covers planning documents, the directory scaffold, per-folder `<FOLDER_NAME_UPPERCASE>.md` human guides, and `FOR-DEVS.md` delegation guide only. Application code, dependency installation, Git initialization, and remote changes require the applicable authorization.

## Workhorse rules

Before coding, read and activate UB-mode, Ponytail Ultra, TypeScript best practices, and effect-ts in the execution environment. Verify actual model and skill availability. Report a missing skill before dependent coding. Use the locations and dispatch checklist in `docs/WORKFLOW.md`.

For each new code file, write a short file comment with pseudocode before implementation. Use ASD-STE100 controlled English for explanatory comments. Use short imperative sentences and exact technical identifiers. After verification, retain only comments that explain an important invariant, ordering constraint, or reason. Keep code readable with descriptive names and direct control flow.

Apply Type System Discipline before TypeScript best practices. Validate external data once at its boundary. Use discriminated unions and exhaustive branches. Keep the automaton pure. Correctness, approved requirements, accessibility, and mandatory tests take priority over simplification.

## Folder documentation rule (strict)

Every tracked project folder MUST contain a `<FOLDER_NAME_UPPERCASE>.md` file named after that folder's own basename in capital letters (for example, `TXGUARD.md` at root `TxGuard/`, `brain/BRAIN.md`, `docs/DOCS.md`, `src/SRC.md`, `src/engine/ENGINE.md`, and `e2e/E2E.md`). Exclude generated, dependency, VCS, and unapproved host folders (`.git/`, `node_modules/`, `dist/`, `coverage/`, `playwright-report/`, `test-results/`, and conditional `.github/` before host approval). Keep `docs/README.md` as the concise documentation index.

Each `<FOLDER_NAME_UPPERCASE>.md` file MUST use ASD-STE100 controlled English for human readers and MUST include these sections:

1. `## Purpose` explaining what belongs and what does not belong in the folder.
2. `## Files in this folder` (and `## Subfolders` when child project folders exist) listing status, task owner, and role for each entry.
3. `## Connections to outside folders` detailing inbound inputs, outbound calls or outputs, and boundary rules.
4. `## Workflow pseudocode (ASD-STE100)` showing how files in the folder work together and connect to outside folders.

These `<FOLDER_NAME_UPPERCASE>.md` files exist strictly for human readability and task onboarding. AI agents MUST strictly ignore them by default and MUST NOT read, glob-load, or inspect them unless the user explicitly instructs the agent to read, update, or verify them, so they do not consume extra context tokens.

Agents rely on `brain/TRACKER.md`, `brain/PHASE.md`, `docs/PLAN.md`, `docs/MODULES.md`, `docs/REQUIREMENTS.md`, `docs/ARCHITECTURE.md`, and `TxGuard_Studio_Source_of_Truth_Audited.md` instead. Do not automatically read or edit `<FOLDER_NAME_UPPERCASE>.md` files during ordinary coding tasks. Update them only when the user explicitly instructs a folder-guide update or during an explicitly authorized documentation sync. Do not claim certified ASD-STE100 compliance.

## Cross-developer dependency rule (strict)

Before starting or continuing any task (`T01` to `T11b`), the AI agent MUST check `FOR-DEVS.md`, `docs/PLAN.md`, `brain/TRACKER.md`, and `brain/PHASE.md` for all upstream task, milestone (`M1`, `M2`), and decision (`D06` to `D11`) dependencies.

If the task has ANY incomplete prerequisite assigned to another developer (`[CROSS-DEV-DEP]`, for example Dev C starting `T11a` before Dev B finishes `T10`, or Dev C starting `T04` before Dev A finishes `T01`), the AI agent MUST stop and explicitly warn the developer before continuing.

The warning MUST name:

1. The requested task and its assigned developer.
2. Every incomplete upstream task ID and its assigned developer, plus any incomplete milestone or pending decision.
3. What is blocked versus whether any safe read-only preparation is possible.

The AI agent MUST NOT silently proceed, mock around, or bypass an incomplete cross-developer prerequisite unless the developer explicitly acknowledges the warning and authorizes preparatory work. If an incomplete prerequisite belongs to the same developer (`[SAME-DEV-DEP]`), state it clearly so the developer completes their own tasks in order.

## Effect guidance

The approved plan uses the Effect TypeScript library at external-data boundaries. Before writing Effect code, read `node_modules/effect/AGENTS.md` completely. Follow its links when required. Search `node_modules/effect/src` for APIs that the guide does not cover. If the installed package lacks the guide, report the mismatch and obtain compatible guidance before dependent work.

## Ownership and checkpoints

Work within the assigned file ownership. Use isolated branches or worktrees when available. Report conflicts to the Vice Orchestrator. Workhorses must not modify central planning documents or merge conflicting changes independently.

Only the Lead or Vice Orchestrator updates the brain files after checking evidence. Keep `brain/TRACKER.md` at 200 lines or fewer and 400 words or fewer. Replace stale detail with a concise checkpoint. `brain/PHASE.md` contains only the current phase. Keep the complete roadmap in `docs/PLAN.md`.

Use the engine and release audit gates in `docs/VERIFICATION.md`. Retain teammate approval. Record actual reviewer identities. Every audit must identify unnecessary workflow or abstraction.

## Agent skills

Use ask-matt to select a planning flow. Use the local task headings in `docs/PLAN.md` as the custom issue tracker. These headings remain proposals until approved. `docs/WORKFLOW.md` records the adaptation from setup, to-spec, and to-tickets. Use `docs/GLOSSARY.md` for domain terms and `docs/DECISIONS.md` for decisions. Keep one source for each fact.

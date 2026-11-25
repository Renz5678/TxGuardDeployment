# TxGuard Studio agent instructions

## Replies to developers

Use ASD-STE100 controlled English in all replies to developers. Start with the answer, next action, or blocker. Use short sentences and active verbs. Give one instruction per step. Use the same term for the same concept. Keep commands, identifiers, and mathematical notation exact.

Explain what a feature does and why it matters to the current task. Define an unfamiliar term at first use. Give one short example when it helps. Keep required checks, evidence, and risks. Omit repeated context. The 250-word briefing limit is a maximum.

In setup briefings and replies about project files, link to [the project file guide](docs/README.md). Its reading order leads to the module index and file contracts.

## Developer briefing

For `setup for dev A`, B, C, or D, accept either letter case. Give the [read-only developer briefing](FOR-DEVS.md#developer-briefing). If the letter is missing or invalid, ask which role to use. Treat the request as an explanation only.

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

Preserve the audited source. Report contradictions. Reconcile proposal conflicts before claiming academic conformance. The current authorization covers planning documents, the directory scaffold, per-folder `<FOLDER_NAME_UPPERCASE>.md` human guides, `FOR-DEVS.md`, and Phase P1 (`T01` scaffold, package installation, and shared engine contracts on a task branch via PR to `dev`). Later phases (`P2`–`P5`) and release actions require their phase-gate authorization.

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

Check the requested action against the phase authorization, developer assignments, and task contract. If another developer's input is missing, stop the action that needs it. Name the blocked action, task, owner, and missing evidence or approval. Continue authorized independent work. A dependency for final acceptance blocks acceptance only. Never claim integration with a substitute implementation.

## Effect guidance

The approved plan uses the Effect TypeScript library at external-data boundaries. Before writing Effect code, read `node_modules/effect/AGENTS.md` completely. Follow its links when required. Search `node_modules/effect/src` for APIs that the guide does not cover. If the installed package lacks the guide, report the mismatch and obtain compatible guidance before dependent work.

## Ownership and checkpoints

Work within the assigned file ownership. Use isolated branches or worktrees when available. Report conflicts to the active lead. Workhorses must not modify central planning documents or merge conflicting changes independently.

Only the designated checkpoint writer updates the brain files after checking evidence. Keep `brain/TRACKER.md` at 200 lines or fewer and 400 words or fewer. Replace stale detail with a concise checkpoint. `brain/PHASE.md` contains only the current phase. Use the team phase gate in FOR-DEVS.md before dispatch. Keep the complete roadmap in `docs/PLAN.md`.

Use the engine and release audit gates in `docs/VERIFICATION.md`. Retain teammate approval. Record actual reviewer identities. Every audit must identify unnecessary workflow or abstraction.

## Agent skills

Use ask-matt to select a planning flow. Use the local task headings in `docs/PLAN.md` as the custom issue tracker. Task contracts are approved under D10; each phase requires phase-gate authorization before dispatch. `docs/WORKFLOW.md` records the adaptation from setup, to-spec, and to-tickets. Use `docs/GLOSSARY.md` for domain terms and `docs/DECISIONS.md` for decisions. Keep one source for each fact.

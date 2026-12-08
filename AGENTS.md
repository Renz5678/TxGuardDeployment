# TxGuard Studio agent instructions

## Replies to developers

Use ASD-STE100 controlled English in all replies to developers. Start with the answer, next action, or blocker. Use short sentences and active verbs. Give one instruction per step. Use the same term for the same concept. Keep commands, identifiers, and mathematical notation exact.

Explain what a feature does and why it matters to the current task. Define an unfamiliar term at first use. Give one short example when it helps. Keep required checks, evidence, and risks. Omit repeated context. The 250-word briefing limit is a maximum.

In setup briefings and replies about project files, link to [the project file guide](docs/README.md). Its reading order leads to the module index and file contracts.

## Developer setup and briefing

For `setup for dev A`, `B`, `C`, or `D`, accept either letter case. If the letter is missing or invalid, ask which role to use (`Dev A` Joe The Mark, `Dev B` Ali The Andrei, `Dev C` Renz The Law, or `Dev D` Bea The Goat).

Setup is no longer read-only. Follow [the developer setup and briefing procedure](FOR-DEVS.md#developer-setup-and-briefing):

1. Check `.txguard-setup-done` (ignored by Git). It stores `role`, `status=ok`, and the SHA-256 hashes of `Dockerfile` and `package-lock.json` (when those files exist).
2. If `.txguard-setup-done` exists with `status=ok`, matches the current role, and matches the current `Dockerfile` and `package-lock.json` hashes (or both files are not created yet), skip Docker and Git bootstrap and print only the concise ASD-STE100 role briefing.
3. Otherwise, run the safe idempotent Docker and Git bootstrap once. Never discard uncommitted work, force-reset branches, or write `status=ok` when a step fails. Stop and report exact fix steps if Docker or Git fails.
4. Print the concise ASD-STE100 role briefing (under 250 words) linking to [the project file guide](docs/README.md).

## Start here

1. Read `brain/TRACKER.md` for the last verified action and the authorization state.
2. Read `brain/PHASE.md` for the current phase and its exit checklist.
3. Read the task in `docs/PLAN.md` and its linked requirements and contracts.
4. Read `TxGuard_Studio_Source_of_Truth_Audited.md` before a formal engine change.
5. Read `FOR-DEVS.md` before starting or continuing a delegated task to verify its developer assignment and per-task dependencies.

Do not read `brain/history.md` during ordinary startup. Read historical records only to investigate a regression or version-specific decision that current documents and Git references cannot resolve.

## Authority

The user team approves product requirements, architecture, technology, and scope changes. Record options, trade-offs, recommendations, status, and an approval reference in `docs/DECISIONS.md`. Agents cannot turn a recommendation or silence into approval.

Preserve the audited source. Report contradictions. Reconcile proposal conflicts before claiming academic conformance. Balanced decisions `D01`–`D13` (with `D05` and `D12` retired) and Phase `P1` (`T01` scaffold, Docker setup, package installation, and shared contracts on a task branch via PR to `dev`) are approved. Downstream tasks follow the per-task dependency gates in `FOR-DEVS.md`, with `M1` before `T10` integration and `M2` before `dev` to `main` release.

## Documentation set

`docs/README.md`, `docs/`, `FOR-DEVS.md`, and planned root `README.md` form the single documentation set. The 21 per-folder `<FOLDER_NAME_UPPERCASE>.md` guides were deleted under `D12`. Do not recreate them.

## Workhorse rules

Before coding, check and activate `UB-mode`, `Ponytail` Ultra, and `TypeScript best practices` in the execution environment (`effect-ts` is removed under `D05`). If a local skill plugin is unavailable on a teammate's machine, warn once in the task output and follow the core coding rules below instead of blocking work. Use the checklist in `docs/WORKFLOW.md`.

Core coding rules when coding directly or falling back:

- Write a short file comment with pseudocode in ASD-STE100 controlled English before implementation. After verification, retain only comments that explain an important invariant, ordering constraint, or reason.
- Apply Type System Discipline before TypeScript best practices: use discriminated unions, exhaustive branches, and boundary validation. Keep `src/engine/` 100% pure TypeScript with zero UI, DOM, timer, or network imports.
- Apply Ponytail Ultra: write the smallest complete change that passes real behavior tests (`tokenize`, `validate`, direct `R1`–`R14` transitions, and component/E2E workflows). Keep `GSAP` `gsap.context()` cleanup and `prefers-reduced-motion` handling in `StackView.tsx`, and keep `Monaco` offline workers + accessible text summary in `SequenceEditor.tsx`.

## Cross-developer dependency rule (strict)

Check the requested action against the active authorization, developer assignments, and per-task dependency gates in `FOR-DEVS.md`. If another developer's prerequisite contract is missing, stop the action that needs it. Name the blocked action, task, owner, and missing PR or input. Continue authorized independent work. A dependency for final acceptance blocks acceptance only. Never claim integration with a substitute implementation.

## Ownership and checkpoints

Work within assigned file ownership. Create one fresh task branch per task from latest `origin/dev` using `<dev>-v1-<TaskID>` (`Dev A`: `jm`, `Dev B`: `ali`, `Dev C`: `renz`, `Dev D`: `bea`; example: `jm-v1-T01`). Never commit task changes directly to `dev` or `main`, and never reuse one branch across two tasks (for example, keep `T08` and `T09` on separate branches). Report conflicts to the active lead (**Neon**). Workhorses must not modify central planning documents or merge conflicting changes independently.

Only the designated checkpoint writer updates `brain/TRACKER.md` and `brain/PHASE.md` after checking evidence. Keep `brain/TRACKER.md` at 200 lines or fewer and 400 words or fewer. Replace stale detail with a concise checkpoint. `brain/PHASE.md` contains only the current active focus. Keep the complete roadmap in `docs/PLAN.md`.

Use the `M1` and `M2` Neon audits and teammate PR reviews in `docs/VERIFICATION.md` (`Astra` dual audits and Codex/OpenAI services are optional/removed under `D03`). Retain teammate approval and record actual reviewer identities.

## Agent skills

Use `docs/PLAN.md` task headings as the local issue tracker. Task contracts are approved under `D10`; per-task gates in `FOR-DEVS.md` control task readiness. `docs/WORKFLOW.md` records routing and commit rules. Use `docs/GLOSSARY.md` for domain terms and `docs/DECISIONS.md` for decisions. Keep one source for each fact.

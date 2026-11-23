# Developer assignments

Open the project on the latest `dev` branch. In the agent chat, type `setup for dev a`. Use your assigned letter (A, B, C, or D). Run it again after a handoff.

## Developer briefing

Give the developer a read-only briefing in plain English. Keep it under 250 words.

1. Read `brain/PHASE.md`, `brain/TRACKER.md`, the assignments below, and the relevant contract in `docs/PLAN.md`. Identify the active lead from the harness and model in `docs/WORKFLOW.md`.
2. List the developer's tasks in phase order. Name their next task, deliverable, owned files, inputs, and input owners.
3. State what the developer can do today. Check the phase gate, approvals, and merged PRs to `dev`. Cite the PR or approval when available. Mark missing evidence as unverified. Separate start conditions from final test dependencies.
4. List the completion checks. If coding is authorized, name the required skills and suggest a task branch from `origin/dev`. Explain the PR target and teammate review.
5. End with one sentence the developer can send to the next owner after merge. Include the PR, the delivered input, and what it unlocks.

## Team phase gate

Work in parallel inside the current phase. Start the next phase only when all assigned work in this phase meets its exit checks, all required task PRs have merged into `dev`, and the next phase is authorized. One lead records the evidence and updates the shared phase checkpoint. A developer who finishes early can review a teammate's PR or help verify the current phase. The [roadmap](docs/PLAN.md#major-phases) lists each exit gate.

## Start and hand off a task

For coding tasks, activate the four [required skills](docs/WORKFLOW.md#required-skills) in the current harness before editing code. If a skill is unavailable, report it and pause the dependent work. Follow the [commit and PR message rules](docs/WORKFLOW.md#commit-and-pr-messages).

1. Check the current phase and your task's start conditions.
2. Create a short-lived branch from the latest `origin/dev`. Use a name such as `feat/t04-transitions`.
3. Open one PR to `dev` for the task or a shared contract that other tasks need. List the changes, affected rules, and test results. Attach a screenshot or video for a UI change.
4. Get one teammate review and passing CI. For an engine change, check the affected R1–R14 rules against the source. After a conflict fix, run the checks again.
5. Merge the reviewed PR into `dev`. Tell the next owner which PR merged, what it supplies, and which action can start. Bring the latest `dev` into an active branch before testing the integration.

At M2, open the release PR from `dev` to `main`. Merge after the required tests, both audits, and teammate approval cover the same revision. Run the classroom demo from `main` before submission.

## P1 · Prepare the engine

**T01 · Dev A · Target under one hour.** Confirm the identifiers (D06), contracts (D10), owners, and toolchain (D11). Set up Vite, strict TypeScript, and Vitest. Publish `config.ts` and `types.ts`. Include the function signatures for `tokenize`, `stepTransition`, and `formatDiagnostic`. Run the type check and an engine contract test. Give the group the verified revision.

## P2 · Build and test the engine

Start these four tasks together after T01. Confirm D07 before work that depends on the grammar. Each developer owns the tests for their files.

| Task | Owner | Work | Completion check |
|---|---|---|---|
| T02 | Dev A | Write the 21 golden sequences and eight parser fixture groups. | Check expected results against the source with a second reader. |
| T03 | Dev B | Write the tokenizer and diagnostics. | Run all T02 parser fixtures. Check physical line numbers. |
| T04 | Dev C | Write the stack operations and transition rules. | Test all 15 rule cases. Test R14 directly. |
| T05 | Dev D | Write the trace, validator, and public exports. Use the T01 signatures. | Connect the T03 and T04 implementations. Run all 21 T02 sequences. Check the immutable trace. |

If a required input is missing, stop the action that needs it. Name the task, its owner, and the missing input. For example, Dev D can write the validator while Dev C works on T04. Dev D must wait for T04 to verify the integrated validator.

## M1 · Check the engine and agree on UI types

Complete T02 through T05. At M1 and M2, Neon reviews the primary evidence. Astra checks that evidence independently and reviews the first audit. Record unresolved defects and work the team can remove. Get teammate approval. See the [audit and release checks](docs/VERIFICATION.md).

After the M1 review, allow 15 minutes for the UI handoff. Dev A publishes the exact `SimulationFrame` and callback types for all panels. Use one immutable trace. Frame 0 has no event. For frame `k > 0`, use event `trace[k - 1]`. Keep `frameIndex` separate from the event’s one-based `step`. Dev A adds the required shadcn/ui components to `src/components/ui/` once.

## P3 · Build the panels

Start these tasks together after the UI handoff. Use the shared types in each panel.

| Task | Owner | Files and responsibility |
|---|---|---|
| T06 | Dev B | Build the editor, result panel, and example loader. Bundle the Monaco workers locally. Set up React component tests. |
| T07 | Dev A | Build the simulation store and playback controls. Apply the approved D08 limit policy. |
| T08 | Dev D | Build the stack view and trace table. Display the stack from bottom to top. Mark the rightmost symbol as the top. |
| T09 | Dev C | Build the state diagram and rule table. Show the state and rule for the selected frame. |

## P4 · Connect the panels

**T10 · Dev B leads one short session after T06 through T09.** Dev B owns the app entry, `App.tsx`, its tests, and `globals.css`. Dev A, Dev C, and Dev D connect their panels with Dev B or submit fixes to their own files. Dev B makes all edits to the shared layout. Mount the app. Check that all panels show the same frame for G08 and G12.

## P5 · Verify the release

After T10, Dev D publishes the Playwright configuration and shared test helpers. Dev C can write the presentation notes during setup.

| Task | Owner | Deliverable |
|---|---|---|
| T11a | Dev C | Use the shared helpers for the valid and rejected sequence tests. Verify `PRESENTATION_NOTES.md`. |
| T11b | Dev D | Test playback, offline use, and accessibility. Verify `USER_GUIDE.md`. |

At M2, check the unit, integration, E2E, TypeScript, lint, formatting, build, accessibility, and offline results. Use the approved D08 limits. Resolve D09 before claiming academic conformance. Complete both reviews and obtain teammate approval.

Use the [task contracts](docs/PLAN.md) for acceptance criteria and the [module index](docs/MODULES.md) for exact file paths.

# Developer delegation and task dependency guide (`FOR-DEVS.md`)

Status: `ACTIVE (P0 delegation reference under D13; code implementation awaiting P1 and D06 to D11 approvals)`

This file is the standalone 4-developer task assignment and dependency reference for TxGuard Studio. It stays separate from the task definitions in [docs/PLAN.md](docs/PLAN.md), the module contracts in [docs/MODULES.md](docs/MODULES.md), and the formal requirements in [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md). Final student names for Dev A through Dev D are confirmed under `D11` in [docs/DECISIONS.md](docs/DECISIONS.md), and code implementation begins only after explicit `P1` authorization.

## Dependency tags

Every task and audit gate below carries one or more explicit tags so developers and AI agents can see blockers at a glance:

- `[INDEPENDENT-TASK]` marks a task that depends on no other code task (only `P0` decisions and authorization). Only `T01` carries this tag.
- `[INDEPENDENT-IN-WAVE]` marks a task that is completely independent of sibling tasks in the same phase wave once its upstream gate completes (`T02`, `T03`, and `T04` in `P2`; `T06`, `T07`, `T08`, and `T09` in `P3`; `T11a` and `T11b` in `P5`).
- `[SAME-DEV-DEP]` marks a prerequisite owned earlier by the same developer.
- `[CROSS-DEV-DEP]` marks a prerequisite task or milestone owned by another developer. Any incomplete `[CROSS-DEV-DEP]` triggers the mandatory AI agent warning rule in [AGENTS.md](AGENTS.md).
- `[DECISION-GATE]` marks pending `P0` decisions (`D06` to `D11`) in [docs/DECISIONS.md](docs/DECISIONS.md) that gate final constants, grammar, or limits.

## Equal-difficulty 4-developer split (overlapping dependencies)

Each developer receives **1 Hard task**, **1 Medium task**, and **1 Light or split task**. Swapping `T06` and `T08` between Dev B and Dev D compared with an initial naive split keeps overlapping dependencies within each developer's track while preserving full 3-way parallelism in `P2`, 4-way parallelism in `P3`, and 2-way parallelism in `P5`.

| Dev | Hard task (1 each) | Medium task | Light or split task | Overlapping dependency rationale | Phase flow and review role |
|---|---|---|---|---|---|
| **Dev A** | `T07` (`simulationStore.ts`, `PlaybackControls.tsx`) | `T01` (Scaffold, Vite, offline Monaco workers, `types.ts`, `config.ts`, `test/setup.ts`) | `T02` (Hand-transcribed `G01` to `G21` and `P01` to `P08` fixtures) | `T02` depends directly on `T01` (same-dev handoff with zero cross-dev wait from `P1` to `P2`). `T01`, `T02`, and `T07` share core `types.ts` contracts and `D06` constants. | Codes in `P1`, `P2`, `P3`. Reviews `P4` (`T10`) and `P5` (`T11`). |
| **Dev B** | `T10` (`App.tsx`, `globals.css`, workspace integration) | `T03` (`tokenizer.ts`, `diagnostics.ts`) | `T06` (`SequenceEditor.tsx`, `ResultPanel.tsx`, Effect `examples.ts`) | `T03` and `T06` share `D06` and `D07` grammar, physical-line attribution, and the §6.6 diagnostic catalogue. `T10` directly depends on `T06` (same-dev handoff into `App.tsx`). | Codes in `P2`, `P3`, `P4`. Reviews `P1` (`T01`) and `P5` (`T11`). |
| **Dev C** | `T04` (`stack.ts`, `transitions.ts`, `R1` to `R14`) | `T09` (`StateDiagram.tsx`, `FormalRules.tsx`) | `T11a` (`valid-sequence.spec.ts`, `rejected-sequence.spec.ts`, `PRESENTATION_NOTES.md`) | `T04` and `T09` share `D06` finite identifiers and the exact 15-case §3.2 rule table. `T11a` verifies and demonstrates those exact valid and rejected flows (`G08`, `G06`, `G12`, `G15`). | Codes in `P2`, `P3`, `P5`. Reviews `P1` (`T01`) and `P4` (`T10`). |
| **Dev D** | `T05` (`validator.ts`, `trace.ts`, `index.ts`) | `T08` (`StackView.tsx`, `TransitionTrace.tsx`) | `T11b` (`playback.spec.ts`, `offline-accessibility.spec.ts`, `USER_GUIDE.md`) | `T05` creates the immutable `TransitionEvent` array and before/after stack snapshots that `T08` renders directly. `T11b` tests `ε`-frame seeking, offline assets, accessibility, and user instructions. | Codes in `P2`, `P3`, `P5`. Reviews `P1` (`T01`) and `P4` (`T10`). |

## Master task dependency matrix

| Task | Owner | Tags | Must complete before running | Independent of (parallel peers) | Unblocks |
|---|---|---|---|---|---|
| `T01` | Dev A | `[INDEPENDENT-TASK]` `[DECISION-GATE: P1 auth, D10, D11; D06 for final IDs]` | No code prerequisites (`P1` approval and `D10`–`D11` gates only). | All other code tasks (none run concurrently in `P1`). | `T02`, `T03`, `T04`, `T05` |
| `T02` | Dev A | `[SAME-DEV-DEP: T01 (Dev A)]` `[INDEPENDENT-IN-WAVE: T03, T04]` `[DECISION-GATE: D06, D07]` | `T01` (Dev A), plus `D06` and `D07`. | `T03` (Dev B), `T04` (Dev C). | Final acceptance of `T03` (Dev B), `T05` (Dev D), and `M1`. |
| `T03` | Dev B | `[CROSS-DEV-DEP: T01 (Dev A) to start; T02 (Dev A) for final parser acceptance]` `[INDEPENDENT-IN-WAVE: T04]` `[DECISION-GATE: D06, D07]` | `T01` (Dev A) to start; `T02` (Dev A) for final parser acceptance; `D06` and `D07`. | `T04` (Dev C). | `T05` (Dev D) and `M1`. |
| `T04` | Dev C | `[CROSS-DEV-DEP: T01 (Dev A)]` `[INDEPENDENT-IN-WAVE: T02, T03]` `[DECISION-GATE: D06]` | `T01` (Dev A), plus `D06` for final identifier set. | `T02` (Dev A), `T03` (Dev B). | `T05` (Dev D) and `M1`. |
| `T05` | Dev D | `[CROSS-DEV-DEP: T01 (Dev A), T03 (Dev B), T04 (Dev C); T02 (Dev A) for final integrated acceptance]` | `T01` (Dev A) for types; `T03` (Dev B) for diagnostics; `T04` (Dev C) for transitions; `T02` (Dev A) for final golden run. | `trace.ts` and test skeletons can draft after `T01` independently of `T03` and `T04`. | `M1`. |
| `M1` | All Devs | `[CROSS-DEV-DEP: T02 (Dev A), T03 (Dev B), T04 (Dev C), T05 (Dev D)]` | `T02` (Dev A), `T03` (Dev B), `T04` (Dev C), `T05` (Dev D), Argon and Astra audits, teammate sign-off. | Audit gate only. | `T06` (Dev B), `T07` (Dev A), `T08` (Dev D), `T09` (Dev C). |
| `T06` | Dev B | `[SAME-DEV-DEP: T03 (via M1)]` `[CROSS-DEV-DEP: M1 (Dev A T02, Dev C T04, Dev D T05)]` `[INDEPENDENT-IN-WAVE: T07, T08, T09]` `[DECISION-GATE: D06, D07]` | `M1` engine audit gate, plus `D06` and `D07`. | `T07` (Dev A), `T08` (Dev D), `T09` (Dev C). | `T10` (Dev B). |
| `T07` | Dev A | `[SAME-DEV-DEP: T01, T02 (via M1)]` `[CROSS-DEV-DEP: M1 (Dev B T03, Dev C T04, Dev D T05)]` `[INDEPENDENT-IN-WAVE: T06, T08, T09]` `[DECISION-GATE: D08 for final limits]` | `M1` engine audit gate, plus `D08` before final limit enforcement. | `T06` (Dev B), `T08` (Dev D), `T09` (Dev C). Shares `src/components/trace/` folder with `T08` on disjoint files. | `T10` (Dev B). |
| `T08` | Dev D | `[SAME-DEV-DEP: T05 (via M1)]` `[CROSS-DEV-DEP: M1 (Dev A T02, Dev B T03, Dev C T04)]` `[INDEPENDENT-IN-WAVE: T06, T07, T09]` | `M1` engine audit gate. | `T06` (Dev B), `T07` (Dev A), `T09` (Dev C). Shares `src/components/trace/` folder with `T07` on disjoint files. | `T10` (Dev B). |
| `T09` | Dev C | `[SAME-DEV-DEP: T04 (via M1)]` `[CROSS-DEV-DEP: M1 (Dev A T02, Dev B T03, Dev D T05)]` `[INDEPENDENT-IN-WAVE: T06, T07, T08]` `[DECISION-GATE: D06]` | `M1` engine audit gate, plus `D06`. | `T06` (Dev B), `T07` (Dev A), `T08` (Dev D). | `T10` (Dev B). |
| `T10` | Dev B | `[SAME-DEV-DEP: T06 (Dev B)]` `[CROSS-DEV-DEP: T07 (Dev A), T08 (Dev D), T09 (Dev C)]` `[DECISION-GATE: D08 for final limits]` | `T06` (Dev B), `T07` (Dev A), `T08` (Dev D), `T09` (Dev C), plus `D08` before final limits. | Runs alone in `P4` while Dev A, Dev C, and Dev D support or review. | `T11a` (Dev C), `T11b` (Dev D). |
| `T11a` | Dev C | `[CROSS-DEV-DEP: T10 (Dev B)]` `[INDEPENDENT-IN-WAVE: T11b]` `[DECISION-GATE: D08; D09 for academic claim]` | `T10` (Dev B), approved limits (`D08`), and `D09` for academic conformance claims. | `T11b` (Dev D). | `M2`. |
| `T11b` | Dev D | `[CROSS-DEV-DEP: T10 (Dev B)]` `[INDEPENDENT-IN-WAVE: T11a]` `[DECISION-GATE: D08; D09 for academic claim]` | `T10` (Dev B), approved limits (`D08`), and `D09` for academic conformance claims. | `T11a` (Dev C). | `M2`. |
| `M2` | All Devs | `[CROSS-DEV-DEP: T11a (Dev C), T11b (Dev D)]` | `T11a` (Dev C), `T11b` (Dev D), Argon and Astra release audits, teammate sign-off. | Final release gate. | Classroom handoff. |

## Per-task dependency breakdown

### `T01` - Scaffold and shared contracts

- **Owner and difficulty:** Dev A (Medium).
- **Tags:** `[INDEPENDENT-TASK]` `[DECISION-GATE: P1 auth, D10, D11; D06 for final IDs]`
- **Owned files:** Root application and tooling config, `src/main.tsx`, initial `src/app/App.tsx`, `src/app/App.test.tsx`, base `src/styles/globals.css`, `src/engine/types.ts`, `src/engine/config.ts`, `src/test/setup.ts` (`ci.yml` after Git host approval).
- **Same-dev prerequisites:** None.
- **Cross-dev prerequisites:** None.
- **Decision and milestone gates:** Explicit `P1` authorization plus `D10` and `D11` in [docs/DECISIONS.md](docs/DECISIONS.md); `D06` before finalizing `config.ts` constants.
- **Parallel-independent peers:** None (single setup task before `P2` fans out).
- **Unblocks:** `T02` (Dev A), `T03` (Dev B), `T04` (Dev C), `T05` (Dev D).

### `T02` - Reference fixture corpus

- **Owner and difficulty:** Dev A (Light).
- **Tags:** `[SAME-DEV-DEP: T01 (Dev A)]` `[INDEPENDENT-IN-WAVE: T03, T04]` `[DECISION-GATE: D06, D07]`
- **Owned files:** `src/test/fixtures/golden.ts`, `src/test/fixtures/parser.ts`.
- **Same-dev prerequisites:** `T01` (Dev A) for `src/engine/types.ts` contracts and test setup.
- **Cross-dev prerequisites:** None.
- **Decision and milestone gates:** `D06` and `D07` in [docs/DECISIONS.md](docs/DECISIONS.md); independent reader check per [docs/VERIFICATION.md](docs/VERIFICATION.md).
- **Parallel-independent peers:** `T03` (Dev B) and `T04` (Dev C).
- **Unblocks:** Final parser acceptance of `T03` (Dev B), final integrated acceptance of `T05` (Dev D), and `M1`.

### `T03` - Whole-source tokenizer

- **Owner and difficulty:** Dev B (Medium).
- **Tags:** `[CROSS-DEV-DEP: T01 (Dev A) to start; T02 (Dev A) for final parser acceptance]` `[INDEPENDENT-IN-WAVE: T04]` `[DECISION-GATE: D06, D07]`
- **Owned files:** `src/engine/tokenizer.ts`, `src/engine/tokenizer.test.ts`, `src/engine/diagnostics.ts`, `src/engine/diagnostics.test.ts`.
- **Same-dev prerequisites:** None.
- **Cross-dev prerequisites:** `T01` (Dev A) before coding; `T02` (Dev A) before final parser fixture acceptance.
- **Decision and milestone gates:** `D06` and `D07` in [docs/DECISIONS.md](docs/DECISIONS.md).
- **Parallel-independent peers:** `T04` (Dev C), and `T02` (Dev A) during initial unit test drafting.
- **Unblocks:** `T05` (Dev D) and `M1`.

### `T04` - Stack and one-step transitions

- **Owner and difficulty:** Dev C (Hard).
- **Tags:** `[CROSS-DEV-DEP: T01 (Dev A)]` `[INDEPENDENT-IN-WAVE: T02, T03]` `[DECISION-GATE: D06]`
- **Owned files:** `src/engine/stack.ts`, `src/engine/stack.test.ts`, `src/engine/transitions.ts`, `src/engine/transitions.test.ts`.
- **Same-dev prerequisites:** None.
- **Cross-dev prerequisites:** `T01` (Dev A) for `src/engine/types.ts` and `src/engine/config.ts`.
- **Decision and milestone gates:** `D06` in [docs/DECISIONS.md](docs/DECISIONS.md) before locking finite rule enumeration.
- **Parallel-independent peers:** `T02` (Dev A) and `T03` (Dev B).
- **Unblocks:** `T05` (Dev D) and `M1`.

### `T05` - Validator, immutable trace, and diagnostics

- **Owner and difficulty:** Dev D (Hard).
- **Tags:** `[CROSS-DEV-DEP: T01 (Dev A), T03 (Dev B), T04 (Dev C); T02 (Dev A) for final integrated acceptance]`
- **Owned files:** `src/engine/validator.ts`, `src/engine/validator.test.ts`, `src/engine/trace.ts`, `src/engine/trace.test.ts`, `src/engine/index.ts`.
- **Same-dev prerequisites:** None.
- **Cross-dev prerequisites:** `T01` (Dev A) for types (allows early drafting of `trace.ts` and test skeletons); `T03` (Dev B) for `diagnostics.ts`; `T04` (Dev C) for `stack.ts` and `transitions.ts`; `T02` (Dev A) for final golden acceptance.
- **Decision and milestone gates:** `M1` engine audit cannot pass until `T05` integrates `T02`, `T03`, and `T04`.
- **Parallel-independent peers:** `trace.ts` drafting can overlap `T02`, `T03`, and `T04` once `T01` lands.
- **Unblocks:** `M1` engine audit gate (which unblocks all of `P3`).

### `T06` - Enter a sequence and read its result

- **Owner and difficulty:** Dev B (Medium).
- **Tags:** `[SAME-DEV-DEP: T03 (via M1)]` `[CROSS-DEV-DEP: M1 (Dev A T02, Dev C T04, Dev D T05)]` `[INDEPENDENT-IN-WAVE: T07, T08, T09]` `[DECISION-GATE: D06, D07]`
- **Owned files:** `src/components/editor/SequenceEditor.tsx`, `SequenceEditor.test.tsx`, `src/components/results/ResultPanel.tsx`, `ResultPanel.test.tsx`, `src/data/examples.json`, `src/data/examples.ts`, `examples.test.ts`.
- **Same-dev prerequisites:** `T03` (Dev B) via `M1` (provides tokenizer diagnostics and line mapping).
- **Cross-dev prerequisites:** `M1` completion including `T02` (Dev A), `T04` (Dev C), and `T05` (Dev D).
- **Decision and milestone gates:** `M1` engine audit, plus `D06` and `D07` for sample data and grammar help.
- **Parallel-independent peers:** `T07` (Dev A), `T08` (Dev D), `T09` (Dev C).
- **Unblocks:** `T10` (Dev B).

### `T07` - Navigate a completed run

- **Owner and difficulty:** Dev A (Hard).
- **Tags:** `[SAME-DEV-DEP: T01, T02 (via M1)]` `[CROSS-DEV-DEP: M1 (Dev B T03, Dev C T04, Dev D T05)]` `[INDEPENDENT-IN-WAVE: T06, T08, T09]` `[DECISION-GATE: D08 for final limits]`
- **Owned files:** `src/stores/simulationStore.ts`, `simulationStore.test.ts`, `src/components/trace/PlaybackControls.tsx`, `PlaybackControls.test.tsx`.
- **Same-dev prerequisites:** `T01` and `T02` (Dev A) via `M1`.
- **Cross-dev prerequisites:** `M1` completion including `T03` (Dev B), `T04` (Dev C), and `T05` (Dev D).
- **Decision and milestone gates:** `M1` engine audit, plus `D08` before finalizing application-limit enforcement.
- **Parallel-independent peers:** `T06` (Dev B), `T08` (Dev D), `T09` (Dev C). Note: `T07` and `T08` share the `src/components/trace/` directory on strictly separate files.
- **Unblocks:** `T10` (Dev B).

### `T08` - Inspect the stack and transition history

- **Owner and difficulty:** Dev D (Medium).
- **Tags:** `[SAME-DEV-DEP: T05 (via M1)]` `[CROSS-DEV-DEP: M1 (Dev A T02, Dev B T03, Dev C T04)]` `[INDEPENDENT-IN-WAVE: T06, T07, T09]`
- **Owned files:** `src/components/stack/StackView.tsx`, `StackView.test.tsx`, `src/components/trace/TransitionTrace.tsx`, `TransitionTrace.test.tsx`.
- **Same-dev prerequisites:** `T05` (Dev D) via `M1` (provides the `TransitionEvent` and stack snapshot shape rendered by `T08`).
- **Cross-dev prerequisites:** `M1` completion including `T02` (Dev A), `T03` (Dev B), and `T04` (Dev C).
- **Decision and milestone gates:** `M1` engine audit.
- **Parallel-independent peers:** `T06` (Dev B), `T07` (Dev A), `T09` (Dev C). Note: `T08` and `T07` share `src/components/trace/` on separate files.
- **Unblocks:** `T10` (Dev B).

### `T09` - Inspect states and formal rules

- **Owner and difficulty:** Dev C (Medium).
- **Tags:** `[SAME-DEV-DEP: T04 (via M1)]` `[CROSS-DEV-DEP: M1 (Dev A T02, Dev B T03, Dev D T05)]` `[INDEPENDENT-IN-WAVE: T06, T07, T08]` `[DECISION-GATE: D06]`
- **Owned files:** `src/components/diagram/StateDiagram.tsx`, `StateDiagram.test.tsx`, `src/components/diagram/FormalRules.tsx`, `FormalRules.test.tsx`.
- **Same-dev prerequisites:** `T04` (Dev C) via `M1` (provides the 15-case `R1` to `R14` transition structure modeled in `T09`).
- **Cross-dev prerequisites:** `M1` completion including `T02` (Dev A), `T03` (Dev B), and `T05` (Dev D).
- **Decision and milestone gates:** `M1` engine audit, plus `D06` for finite identifier expansion.
- **Parallel-independent peers:** `T06` (Dev B), `T07` (Dev A), `T08` (Dev D).
- **Unblocks:** `T10` (Dev B).

### `T10` - One synchronized Studio workspace

- **Owner and difficulty:** Dev B (Hard).
- **Tags:** `[SAME-DEV-DEP: T06 (Dev B)]` `[CROSS-DEV-DEP: T07 (Dev A), T08 (Dev D), T09 (Dev C)]` `[DECISION-GATE: D08 for final limits]`
- **Owned files:** `src/app/App.tsx`, `src/app/App.test.tsx`, `src/styles/globals.css`, used `src/components/ui/` primitives.
- **Same-dev prerequisites:** `T06` (Dev B).
- **Cross-dev prerequisites:** `T07` (Dev A), `T08` (Dev D), and `T09` (Dev C).
- **Decision and milestone gates:** `D08` in [docs/DECISIONS.md](docs/DECISIONS.md) before finalizing application-limit behavior.
- **Parallel-independent peers:** None (single integration task for `P4`).
- **Unblocks:** `T11a` (Dev C) and `T11b` (Dev D).

### `T11a` - Valid and rejected E2E flows and presenter guide

- **Owner and difficulty:** Dev C (Split Medium).
- **Tags:** `[CROSS-DEV-DEP: T10 (Dev B)]` `[INDEPENDENT-IN-WAVE: T11b]` `[DECISION-GATE: D08; D09 for academic claim]`
- **Owned files:** `e2e/valid-sequence.spec.ts`, `e2e/rejected-sequence.spec.ts`, `docs/PRESENTATION_NOTES.md` (returned for Lead integration).
- **Same-dev prerequisites:** `T04` and `T09` indirectly through `T10`.
- **Cross-dev prerequisites:** `T10` (Dev B) workspace integration.
- **Decision and milestone gates:** `D08` for approved limits; `D09` for academic conformance claims.
- **Parallel-independent peers:** `T11b` (Dev D).
- **Unblocks:** `M2` release audit gate.

### `T11b` - Playback, offline, and accessibility E2E flows and user guide

- **Owner and difficulty:** Dev D (Split Medium).
- **Tags:** `[CROSS-DEV-DEP: T10 (Dev B)]` `[INDEPENDENT-IN-WAVE: T11a]` `[DECISION-GATE: D08; D09 for academic claim]`
- **Owned files:** `e2e/playback.spec.ts`, `e2e/offline-accessibility.spec.ts`, `docs/USER_GUIDE.md` (returned for Lead integration), authorized release CI updates.
- **Same-dev prerequisites:** `T05` and `T08` indirectly through `T10`.
- **Cross-dev prerequisites:** `T10` (Dev B) workspace integration.
- **Decision and milestone gates:** `D08` for approved limits; `D09` for academic conformance claims.
- **Parallel-independent peers:** `T11a` (Dev C).
- **Unblocks:** `M2` release audit gate.

## Per-developer handoff checklists

### Dev A (`T01` -> `T02` -> `T07`)

1. Confirm `P1` approval plus `D10` and `D11` (and `D06` before final `config.ts`). Complete `T01` first because Dev B, Dev C, and Dev D cannot code until `T01` lands.
2. Continue directly into `T02` (`[SAME-DEV-DEP: T01]`) while Dev B works on `T03` and Dev C works on `T04`. Finish `T02` early so Dev B (`T03`) and Dev D (`T05`) can verify all corpus expectations.
3. Participate in `M1` engine audit, then build `T07` (`simulationStore.ts` and `PlaybackControls.tsx`) in parallel with `T06`, `T08`, and `T09`.
4. Hand off `T07` to Dev B for `T10`, then serve as an independent reviewer for `P4` (`T10`) and `P5` (`T11a`, `T11b`).

### Dev B (`T03` -> `T06` -> `T10`)

1. Wait for Dev A's `T01` before coding `T03` (and wait for Dev A's `T02` before final parser acceptance). Review `T01` contracts while `T01` is in progress.
2. Hand `diagnostics.ts` from `T03` to Dev D (`T05`) and complete `M1`.
3. Build `T06` (`SequenceEditor.tsx`, `ResultPanel.tsx`, Effect `examples.ts`) in parallel with `T07`, `T08`, and `T09`.
4. Wait for Dev A (`T07`), Dev D (`T08`), and Dev C (`T09`), then run `T10` (`App.tsx` and `globals.css`) to synchronize the full workspace. Hand `T10` to Dev C and Dev D for `T11a` and `T11b`, and review `T11`.

### Dev C (`T04` -> `T09` -> `T11a`)

1. Wait for Dev A's `T01` before coding `T04` (`stack.ts`, `transitions.ts`). Work independently of Dev B (`T03`) and Dev A (`T02`) once `T01` lands.
2. Hand `stack.ts` and `transitions.ts` to Dev D (`T05`) and complete `M1`.
3. Build `T09` (`StateDiagram.tsx`, `FormalRules.tsx`) in parallel with `T06`, `T07`, and `T08`, reusing the exact 15-case `R1` to `R14` model from `T04`.
4. Review `P4` (`T10`), wait for Dev B to finish `T10`, then run `T11a` (`valid-sequence.spec.ts`, `rejected-sequence.spec.ts`, `docs/PRESENTATION_NOTES.md`) in parallel with Dev D (`T11b`) toward `M2`.

### Dev D (`T05` -> `T08` -> `T11b`)

1. Wait for Dev A's `T01` to draft `trace.ts` and test skeletons; wait for Dev B (`T03`), Dev C (`T04`), and Dev A (`T02`) before final `validator.ts` integration in `T05`. Review `T01` contracts while waiting.
2. Expose `index.ts` and pass `M1` engine audit.
3. Build `T08` (`StackView.tsx`, `TransitionTrace.tsx`) in parallel with `T06`, `T07`, and `T09`, directly consuming `T05` snapshots and `TransitionEvent` data.
4. Review `P4` (`T10`), wait for Dev B to finish `T10`, then run `T11b` (`playback.spec.ts`, `offline-accessibility.spec.ts`, `docs/USER_GUIDE.md`) in parallel with Dev C (`T11a`) toward `M2`.

## Mandatory AI agent cross-developer warning rule

Per [AGENTS.md](AGENTS.md) and [docs/WORKFLOW.md](docs/WORKFLOW.md), before starting or continuing any task (`T01` to `T11b`), an AI agent must check this file (`FOR-DEVS.md`), [docs/PLAN.md](docs/PLAN.md), [brain/TRACKER.md](brain/TRACKER.md), and [brain/PHASE.md](brain/PHASE.md).

If the requested task has ANY incomplete prerequisite assigned to another developer (`[CROSS-DEV-DEP]`), the AI agent MUST stop and print an explicit warning before taking any implementation action:

```text
CROSS-DEVELOPER DEPENDENCY WARNING
- Requested task: <Task ID> (assigned to <Dev X>)
- Blocked by incomplete cross-developer tasks: <Upstream Task ID> (assigned to <Dev Y>), ...
- Blocked by pending gates: <M1/M2 or D06-D11 if applicable>
- What cannot proceed safely: <exact integration or dependent acceptance blocked>
- Safe preparatory option (if any): <read-only review or non-dependent test skeleton, or "None">
Confirm if you want to wait for <Dev Y> or proceed only with explicit preparatory authorization.
```

Example warnings:

- If Dev C asks to start `T11a` before Dev B finishes `T10`, the agent warns Dev C that `T11a` has `[CROSS-DEV-DEP: T10 (Dev B)]`, explains that Playwright E2E flows require the integrated workspace in `src/app/App.tsx`, and stops before writing `e2e/` tests.
- If Dev C asks to start `T04` before Dev A finishes `T01`, the agent warns Dev C that `T04` has `[CROSS-DEV-DEP: T01 (Dev A)]`, explains that `src/engine/types.ts` and `src/engine/config.ts` do not exist yet, and stops before creating `src/engine/stack.ts` or `transitions.ts`.

## Dependency flow diagram

```mermaid
flowchart LR
    P0["P0 Approvals (D06-D11, P1 auth)"] --> T01["T01 Scaffold and types (Dev A)"]
    T01 --> T02["T02 Fixtures G01-G21, P01-P08 (Dev A)"]
    T01 --> T03["T03 Tokenizer and diagnostics (Dev B)"]
    T01 --> T04["T04 Stack and R1-R14 transitions (Dev C)"]
    T02 --> T03
    T02 --> T05
    T03 --> T05["T05 Validator, trace, index (Dev D)"]
    T04 --> T05
    T02 --> M1["M1 Engine Audit Gate (All Devs)"]
    T03 --> M1
    T05 --> M1
    M1 --> T06["T06 Editor, results, examples (Dev B)"]
    M1 --> T07["T07 Store and playback controls (Dev A)"]
    M1 --> T08["T08 StackView and TransitionTrace (Dev D)"]
    M1 --> T09["T09 StateDiagram and FormalRules (Dev C)"]
    T06 --> T10["T10 Synchronized workspace (Dev B)"]
    T07 --> T10
    T08 --> T10
    T09 --> T10
    T10 --> T11a["T11a Valid/rejected E2E + notes (Dev C)"]
    T10 --> T11b["T11b Playback/offline E2E + guide (Dev D)"]
    T11a --> M2["M2 Release Audit Gate (All Devs)"]
    T11b --> M2
```

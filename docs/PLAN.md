# Scaffold and implementation plan

Status is APPROVED for balanced decisions (`D01`–`D13`, retiring `D05` Effect adoption and `D12` uppercase folder guides) and Phase `P1` (`T01`) authorization as of 25 November 2026. This file is the complete roadmap and local task tracker. Read [DECISIONS.md](DECISIONS.md) for decision records, [MODULES.md](MODULES.md) for file ownership and pseudocode, and [FOR-DEVS.md](../FOR-DEVS.md) for the team roster and per-task dependency gates.

## Major phases

| Phase | Purpose | Tasks | Gate |
|---|---|---|---|
| P0 | Align source, architecture, and balanced team responsibilities | Planning and decision review | Completed on 25 November 2026 (`D01`–`D13` settled; `D09` conformance note retained). |
| P1 | Scaffold reproducible Vite + Docker environment and shared contracts | T01 (`Joe / Dev A`) | `T01` PR passes Docker/host install, strict type check, and contract test, then merges to `dev`. |
| P2 | Verify tokenizer, formal DPDA transitions, trace, and reference fixtures | T02 (`Bea / Dev D`), T03 (`Ali / Dev B`), T04 (`Renz / Dev C`), T05 (`Joe / Dev A`) | Each task starts on `T01` merge; `M1` engine audit (**Neon**) + teammate approval pass before `T10` merges. |
| P3 | Build editor, playback controller, stack/trace views, and SVG diagram | T06 (`Ali / Dev B`), T07 (`Renz / Dev C`), T08 (`Bea / Dev D`), T09 (`Bea / Dev D`) | Per-task gates (`T08`–`T09` start right after `T01` + `T02`; `T06` after `T03`; `T07` after `T01`). |
| P4 | Integrate one synchronized workspace | T10 (`Ali / Dev B`) | Starts after `T06`–`T09` and `M1` merge; passes synchronized `G08`/`G12` and 100-statement navigation. |
| P5 | Verify browser E2E flows, accessibility, offline run, and release | T11a (`Renz / Dev C`), T11b (`Joe / Dev A`) | `M2` release audit (**Neon**), full Docker Playwright + build checks, and teammate approval before PR to `main`. |

See [FOR-DEVS.md](../FOR-DEVS.md#per-task-dependency-gates) for the per-task dependency graph. Developers start any task whose direct prerequisite contract has merged into `dev`.

## Common task contract

`T01` (Phase `P1`) is AUTHORIZED for dispatch on `jm-v1-T01` from latest `origin/dev`. Every task (`T01`–`T11b`) must use one fresh `<dev>-v1-<TaskID>` branch (`jm`, `ali`, `renz`, `bea`); never commit directly to `dev` or `main`, and never reuse one branch across two tasks. Downstream tasks `T02`–`T11b` start as their per-task gates in [FOR-DEVS.md](../FOR-DEVS.md) clear. Verify `Neon` or `Hydrogen` model assignment and the three core skills (`UB-mode`, `Ponytail` Ultra, `TypeScript best practices`, with warn-and-fallback to `AGENTS.md`) at dispatch. A task is complete only after its acceptance criteria pass, one teammate reviews the PR (checking `R1`–`R14` for engine PRs), and the PR merges into `dev`.

Each task starts with per-file pseudocode comments in ASD-STE100 controlled English. Implement only after reviewing input, output, and failure behavior. Prune redundant comments after verification while keeping important invariants. Keep tests at real boundaries (`tokenize`, `validate`, direct `R1`–`R14` transitions, React Testing Library, and Docker Playwright).

## P0 - Planning and approval

- [x] P0.0 Initial directory scaffold and uppercase folder guides under `D12` (completed 23 November 2026; retired and deleted on 25 November 2026 per `Q5`).
- [x] P0.1 Approve balanced layout, shared `T01` contracts, and 3-task-per-dev split under `D10` and `D13` (approved 25 November 2026).
- [x] P0.2 Confirm `ID = {a,b,c,d,e}` and source §4 grammar under `D06`–`D07` (approved 25 November 2026).
- [x] P0.3 Confirm Docker Playwright + Node `22` LTS container, host `npm` fallback, and named team owners `Dev A`–`Dev D` under `D11` (approved 25 November 2026).
- [x] P0.4 Ratify audited v1.0.1 TypeScript direction while retaining the instructor conformance check under `D09` (approved 25 November 2026).
- [x] P0.5 Lock fixed `1,000`-operation boundary cap (`APPLICATION LIMIT`, pure `validate()`) under `D08` (approved 25 November 2026).
- [x] P0.6 Authorize Phase `P1` (`T01`) and per-task dependency gates (approved 25 November 2026).

## P1 - Reproducible scaffold

### T01 - Scaffold, Docker container, and shared contracts

| Field | Task contract |
|---|---|
| Owner & model | **Dev A · Joe The Mark** (**Neon**). Target under one hour. |
| Dependencies | Approved `D06`, `D10`, `D11`, and Phase `P1` authorization. |
| Inputs | Source §§6, 8, [MODULES.md](MODULES.md), and `mcr.microsoft.com/playwright` (Node `22` LTS). |
| File ownership | `package.json` (`engines.node >= 22`), `package-lock.json`, `.nvmrc` (`22`), `.gitignore` (including `.txguard-setup-done`), `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `src/engine/config.ts`, `src/engine/types.ts`, `src/stores/types.ts`, `src/test/setup.ts`, and finite contract test. |
| Outputs | Verified Docker + host `npm` toolchain, `ID = {a,b,c,d,e}`, `tokenize`/`stepTransition`/`formatDiagnostic` signatures, `SimulationFrame` + UI callback contracts in `src/stores/types.ts`, and DOM test setup. Distinguish disabled moves, enabled ε moves, and rejecting moves. |
| Acceptance and tests | Fresh install from lockfile (in Docker and verified host `Node >= 22`), strict TypeScript type check, and finite Vitest contract test pass. |
| Completion evidence | Merged PR revision to `dev`, Docker + host commands, results, and handoff notice unblocking `T02`, `T03`, `T04`, `T05`, `T07`, `T08`, and `T09`. |

## P2 - Formal engine and fixtures

### T02 - Reference fixture corpus

| Field | Task contract |
|---|---|
| Owner & model | **Dev D · Bea The Goat** (**Hydrogen**). |
| Dependencies | `T01` merged (`src/engine/config.ts`, `src/engine/types.ts`). |
| Inputs | Source §10.2 and formal transition table §3.2. |
| File ownership | `src/test/fixtures/golden.ts`, `src/test/fixtures/parser.ts`, and fixture completeness tests. |
| Outputs | `G01`–`G21` and `P01`–`P08` (with separate `P08` lowercase `begin` and `SAVE(A)` cases). |
| Acceptance | Every fixture ID maps to source §10.2. Stack order (`Z₀` left, top right) and exact reject rules match source. Hand-reviewed independently of engine output. |
| Test expectations | Unique IDs, complete 21 golden + 8 parser fixture groups, expected status, final stack, and critical rule traces (`G08`, `G09`, `G11`, `G12`). |
| Completion evidence | Fixture-to-source check and merged PR to `dev` (unblocks `T03` final run, `T05` golden run, and `T08`/`T09` renders). |

- [ ] T02.1 Transcribe `G01`–`G21` transaction fixtures.
- [ ] T02.2 Transcribe `P01`–`P08` parser fixtures and physical-line cases.
- [ ] T02.3 Check expected rules and stacks against source §10.2.

### T03 - Whole-source tokenizer

| Field | Task contract |
|---|---|
| Owner & model | **Dev B · Ali The Andrei** (**Neon**). |
| Dependencies | `T01` (`D06`–`D07`). `T02` required for final parser fixture acceptance. |
| Inputs | Source §4, §6.6 diagnostic codes, `T01` contracts, `T02` parser fixtures. |
| File ownership | `src/engine/tokenizer.ts`, `src/engine/diagnostics.ts`, and adjacent unit tests. |
| Outputs | Pure tokenizer with 1-based physical line attribution, 0-based operation indices, and full source §6.6 diagnostic catalogue. |
| Acceptance | All `P01`–`P08` fixtures pass. Any malformed line prevents partial operations from running. Exact uppercase syntax, `ID = {a,b,c,d,e}`, LF/CRLF, blank lines, spaces/tabs, and EOF without newline match source §4. |
| Test expectations | `P01`–`P08` plus adjacent commands, whitespace boundaries, unsupported IDs, and malformed line after valid prefix. |
| Completion evidence | Merged PR to `dev` with parser test output and physical line 4 diagnostic example. |

- [ ] T03.1 Write failing notation and line-mapping tests.
- [ ] T03.2 Implement strict tokenizer and §6.6 diagnostic formatter.
- [ ] T03.3 Run all `P01`–`P08` fixtures and verify boundary cases.

### T04 - Stack and one-step transitions

| Field | Task contract |
|---|---|
| Owner & model | **Dev C · Renz The Law** (**Neon**). |
| Dependencies | `T01` (`src/engine/config.ts`, `src/engine/types.ts`). |
| Inputs | Source §3.2 transition table and `T01` contracts. |
| File ownership | `src/engine/stack.ts`, `src/engine/transitions.ts`, and adjacent unit tests. |
| Outputs | Pure immutable stack helpers and one-step `stepTransition` evaluator covering all 15 labeled cases (`R1`–`R14` with `R2a`/`R2b`) plus disabled moves. |
| Acceptance | Every one of the 15 cases fires with exact preconditions. Search cannot cross `B` or pop `Z₀`. Duplicate IDs match nearest savepoint. `R14` preserves every legal top in `qreject` and consumes only input (no ε move). |
| Test expectations | Direct 15-case rule matrix, disabled ε/input combinations, finite state/top/input determinism check, and stack immutability checks. |
| Completion evidence | Merged PR to `dev` with rule-to-test map and finite determinism check. |

- [ ] T04.1 Verify stack primitives (`Z₀` invariant, rightmost top).
- [ ] T04.2 Implement normal-state rules (`R1`–`R7`).
- [ ] T04.3 Implement ε search and trap rules (`R8`–`R14`).
- [ ] T04.4 Verify finite determinism and immutability.

### T05 - Validator, immutable trace, and M1 engine audit

| Field | Task contract |
|---|---|
| Owner & model | **Dev A · Joe The Mark** (**Neon**). |
| Dependencies | Start structure after `T01`. Wire `T03` + `T04` and run `T02` `G01`–`G21` for completion and `M1`. |
| Inputs | `T03`, `T04`, `T02` golden fixtures, source §§6.2–6.6. |
| File ownership | `src/engine/validator.ts`, `src/engine/trace.ts`, `src/engine/index.ts`, and adjacent tests. |
| Outputs | Pure validator, immutable `TransitionEvent` builder, and public `src/engine/index.ts` exports. |
| Acceptance | `G01`–`G21` pass. Every forced ε move is recorded with its initiating physical line. Empty input yields `ACCEPTED` (`CLOSED`, `[Z₀]`). Open scopes yield `ACCEPTED` (`OPEN_SCOPES`). Partial pops remain after rejection. Missing enabled transition on well-typed input throws a software error. |
| Test expectations | Full `G08`/`G09`/`G11`/`G12` traces, duplicate IDs, repeated rollback, terminal rejection with trailing input, determinism across repeated runs, and snapshot immutability. |
| Completion evidence | Merged PR to `dev`, golden test pass, coverage report (`>= 95%` branch, `100%` rules), and `M1` **Neon** audit + teammate review. |

- [ ] T05.1 Implement one-operation consumption and ε exhaustion.
- [ ] T05.2 Build immutable snapshots and line-linked diagnostics.
- [ ] T05.3 Verify `G01`–`G21` and snapshot invariants.
- [ ] T05.4 Complete `M1` **Neon** review in [VERIFICATION.md](VERIFICATION.md) and obtain teammate approval.

## P3 - Independently testable UI features

UI tasks start as soon as their per-task contracts merge into `dev`. Keep controls plain accessible HTML styled with `Tailwind` (no `shadcn/ui`).

### T06 - Enter a sequence and read its result

| Field | Task contract |
|---|---|
| Owner & model | **Dev B · Ali The Andrei** (**Neon**). |
| Dependencies | Starts after `T01` + `T03`; uses `T05` (`src/engine/index.ts`) for full engine integration test. |
| Inputs | Public engine API, `T01` `SimulationFrame`/callback contracts, `T02` fixtures. |
| File ownership | Local `Monaco` worker setup in `vite.config.ts` (coordinated PR), `src/components/editor/SequenceEditor.tsx`, `src/components/results/ResultPanel.tsx`, `src/data/examples.ts`, and adjacent tests. |
| Outputs | `Monaco` editor with offline worker bundling, physical-line diagnostics, accessible text summary outside Monaco, four status displays (`ACCEPTED` closed/open, `REJECTED`, `INPUT ERROR`, `APPLICATION LIMIT`/`SOFTWARE ERROR`), and typed `readonly` example array in `src/data/examples.ts` (no `effect` or `examples.json`). |
| Acceptance | Tests enter source, run real `tokenize`/`validate`, display verdict/line/rule/stack, and focus diagnostic lines. Open scopes show transaction and savepoint counts. Screen-reader summary stays accessible outside Monaco. Bundled examples match `G01`–`G21` verdicts. |
| Test expectations | Accepted closed/open with counts, rejected line/rule/stack, input error, empty source, example descriptions, readable diagnostics, and markup-as-text safety. |
| Completion evidence | Merged PR to `dev` with component tests and editor diagnostic screenshots. |

- [ ] T06.1 Create typed `src/data/examples.ts` and configure local Monaco workers.
- [ ] T06.2 Build `SequenceEditor.tsx` (with accessible outside-Monaco summary) and `ResultPanel.tsx`.
- [ ] T06.3 Exercise input-to-verdict workflows against the real engine.

### T07 - Navigate a completed run and enforce limit boundary

| Field | Task contract |
|---|---|
| Owner & model | **Dev C · Renz The Law** (**Neon**). |
| Dependencies | Starts after `T01` (`src/stores/types.ts`). Uses `T05` for real-engine integration tests. |
| Inputs | Immutable trace events, operation lines, public engine API, `D08` fixed `1,000`-operation boundary cap. |
| File ownership | `src/stores/simulationStore.ts`, `src/components/trace/PlaybackControls.tsx`, and adjacent tests. |
| Outputs | Zustand run controller, `1,000`-operation pre-validation boundary check (`APPLICATION LIMIT`), `N+1` frame selector, `nextStatement` line-group stepping, single playback timer lifecycle, and keyboard-accessible playback buttons. |
| Acceptance | Frame `0` for empty input, `N+1` frames for `N` events, exact `nextStatement` grouping, bounded `seek`, immediate stale-run clear on edit/load/re-run, and single-timer disposal on pause, completion, and unmount. Inputs > `1,000` operations stop with `APPLICATION LIMIT` (never `REJECTED`). |
| Test expectations | Seek inside ε search, `nextStatement` from frame 0 and statement end, `previous`/`reset`, edit during play, new run during play, unmount cleanup, and `999`/`1,000`/`1,001` boundary check with deterministic timers. |
| Completion evidence | Merged PR to `dev` with store and control test output. |

- [ ] T07.1 Implement Zustand store, `1,000`-operation cap, and frame/statement selectors.
- [ ] T07.2 Implement edit/load invalidation and single-timer playback lifecycle.
- [ ] T07.3 Build `PlaybackControls.tsx` and test with deterministic timers and real traces.

### T08 - Inspect the stack and transition history

| Field | Task contract |
|---|---|
| Owner & model | **Dev D · Bea The Goat** (**Hydrogen**). |
| Dependencies | Starts immediately after `T01` (`src/engine/types.ts`, `src/stores/types.ts`, `src/test/setup.ts`) + `T02` fixtures. |
| Inputs | `G08`/`G12` trace snapshots and `T01` frame props. |
| File ownership | `src/components/stack/StackView.tsx`, `src/components/trace/TransitionTrace.tsx`, and adjacent tests. |
| Outputs | Bottom-to-top (`Z₀` left, top right) stack view with visible top marker, `GSAP` push/pop transitions (`gsap.context()` cleanup and `prefers-reduced-motion` bypass), selectable event rows marking input vs. ε moves, and readable text explanation. |
| Acceptance | Stack and active row match every supplied frame. Every ε event remains selectable. Rapid seek/unmount leaves no orphaned `GSAP` tweens. Reduced motion bypasses animation while preserving text feedback. |
| Test expectations | Initial `[Z₀]`, push, pop, retained target, partial rejection, row seek callback, keyboard row activation, `GSAP` cleanup on rapid seek/unmount, and reduced motion. |
| Completion evidence | Merged PR to `dev` with frame comparison and reduced-motion/GSAP cleanup test output. |

- [ ] T08.1 Render bottom-to-top stack order and visible top marker.
- [ ] T08.2 Add `GSAP` push/pop animation with `gsap.context()` cleanup and `prefers-reduced-motion` bypass.
- [ ] T08.3 Build `TransitionTrace.tsx` with ε markers, seek callbacks, and accessible text equivalents.

### T09 - Inspect states and formal rules

| Field | Task contract |
|---|---|
| Owner & model | **Dev D · Bea The Goat** (**Hydrogen**). |
| Dependencies | Starts immediately after `T01` (`src/engine/config.ts`, `src/engine/types.ts`, `src/stores/types.ts`, `src/test/setup.ts`) + `T02` fixtures. |
| Inputs | Source §3.2 formal rules and `G08`/`G12` state/rule pairs. |
| File ownership | `src/components/diagram/StateDiagram.tsx`, `src/components/diagram/FormalRules.tsx`, and adjacent tests. |
| Outputs | Crisp inline `<svg>` textbook DPDA diagram (double circle on `q₀`, active state/rule highlight, concrete `qRB(x)`/`qRL(x)` target label, `R14` trap state, no `React Flow`) plus complete accessible 15-case `FormalRules.tsx` table. |
| Acceptance | Every displayed rule matches source §3.2. `R14` is visible in diagram and table. Grouped search edges show concrete target `x` (`a`–`e`). All 15 cases remain keyboard/screen-reader accessible in the rule table. |
| Test expectations | Metadata parity for all 15 cases, `qRB(a)` vs `qRB(b)` label distinction, rejection highlight, initial accepting state `q₀`, and keyboard focus checks. |
| Completion evidence | Merged PR to `dev` with rule parity tests and SVG diagram screenshots. |

- [ ] T09.1 Build `FormalRules.tsx` 15-case accessible reference table matching source §3.2.
- [ ] T09.2 Build inline `<svg>` `StateDiagram.tsx` with active state, rule, concrete target, and `R14` trap highlights.
- [ ] T09.3 Verify SVG rendering, rule accuracy, and keyboard accessibility.

## P4 - Workspace integration

### T10 - One synchronized Studio workspace

| Field | Task contract |
|---|---|
| Owner & model | **Dev B · Ali The Andrei** (**Neon**). Other devs submit fixes only to their owned panel files if integration reveals a panel issue. |
| Dependencies | `T06`, `T07`, `T08`, `T09`, and `M1` engine gate merged into `dev`. |
| Inputs | Panel components, store controller, and source §7 screen layout. |
| File ownership | `index.html`, `src/main.tsx`, `src/app/App.tsx`, `src/styles/globals.css`, and `src/app/App.test.tsx`. |
| Outputs | Responsive Tailwind workspace with plain accessible HTML controls, keyboard navigation, separated `SOFTWARE ERROR` / `APPLICATION LIMIT` / `INPUT ERROR` / DPDA verdict paths, and single-frame synchronization across all views. |
| Acceptance | Load, validate, step, seek, reset, play/pause, and edit run through `App.tsx`. Final verdict stays clearly distinct from selected playback frame. Unmount disposes playback timer and GSAP contexts cleanly. Smooth navigation verified over a 100-statement input. |
| Test expectations | Mount smoke test, `G08` closed workflow, `G12` partial rejection, empty run, parse failure after valid lines, edit/load invalidation, 100-statement navigation check, and shared-frame parity across editor/stack/diagram/trace. |
| Completion evidence | Merged PR to `dev` with integration output, screenshots, and 100-statement timing note. |

- [ ] T10.1 Wire `examples.ts`, `SequenceEditor`, `ResultPanel`, and `simulationStore` inside `App.tsx`.
- [ ] T10.2 Connect `PlaybackControls`, `StackView`, `TransitionTrace`, `StateDiagram`, and `FormalRules` to one selected frame.
- [ ] T10.3 Verify responsive layout, keyboard focus, `SOFTWARE ERROR` boundary, and 100-statement navigation.

## P5 - Browser verification, docs, and release

Split into two parallel-ready sub-tasks so `Dev A` and `Dev C` finish with uniform load.

### T11b - Playwright setup, playback/offline E2E, lint/format, and User Guide

| Field | Task contract |
|---|---|
| Owner & model | **Dev A · Joe The Mark** (**Neon**). |
| Dependencies | Prep config/lint/guide drafts early; final E2E and M2 verification require `T10` merged into `dev`. |
| Inputs | Built static app (`dist/`), `D08` `1,000`-op cap, source §§8.4, 12, 13. |
| File ownership | `playwright.config.ts`, `e2e/helpers.ts`, `eslint.config.js`, `.prettierrc.json`, `e2e/playback.spec.ts`, `e2e/offline-accessibility.spec.ts`, `docs/USER_GUIDE.md`, root `README.md`, and authorized CI workflow. |
| Outputs | Docker Playwright config + shared helpers, ESLint/Prettier checks, playback & offline/a11y E2E specs, `USER_GUIDE.md`, and `README.md` (Docker primary + host `npm` fallback commands). |
| Acceptance | Production preview runs locally in Docker Playwright with external requests blocked (local Monaco workers verified). Tests cover `999`/`1,000`/`1,001` boundary cap, playback seek/edit invalidation, keyboard navigation, reduced motion, narrow viewport, and lint/format/build checks. |
| Completion evidence | Merged PR to `dev`, Docker E2E logs, coverage/lint/build records, and `M2` **Neon** audit + teammate approval before PR to `main`. |

### T11a - Valid/rejected E2E specs and Presentation Notes

| Field | Task contract |
|---|---|
| Owner & model | **Dev C · Renz The Law** (**Neon**). |
| Dependencies | Draft `PRESENTATION_NOTES.md` early; E2E spec execution requires `T10` and `T11b` (`playwright.config.ts`, `e2e/helpers.ts`) merged into `dev`. |
| Inputs | Built static app (`dist/`), `G06`/`G08`/`G12`/`G15` fixtures, source §15 demo checklist. |
| File ownership | `e2e/valid-sequence.spec.ts`, `e2e/rejected-sequence.spec.ts`, and `docs/PRESENTATION_NOTES.md`. |
| Outputs | Browser E2E specs for valid (`G08`, `G15`) and rejected (`G06`, `G12`) sequences plus presenter script covering rules, ε moves, partial pops, and known limitations (`D09` status). |
| Acceptance | Valid and rejected specs pass against production `dist/` inside Docker Playwright. A teammate can follow `PRESENTATION_NOTES.md` and `USER_GUIDE.md` to deliver the five-part classroom demo from `main`. |
| Completion evidence | Merged PR to `dev`, Docker Playwright output, and `M2` release PR from `dev` to `main`. |

- [ ] T11.1 Publish `playwright.config.ts`, `e2e/helpers.ts`, `eslint.config.js`, and `.prettierrc.json` (`T11b`).
- [ ] T11.2 Pass all Playwright E2E specs against production `dist/` in Docker (`T11a`, `T11b`).
- [ ] T11.3 Verify `USER_GUIDE.md`, `PRESENTATION_NOTES.md`, and `README.md` with a teammate (`T11a`, `T11b`).
- [ ] T11.4 Complete `M2` **Neon** audit + teammate approval, resolve `D09` conformance claim if applicable, and merge `dev` into `main` for the classroom demo.

## Readability and workflow gate

At `M1` and `M2`, trace one command from editor to result using [MODULES.md](MODULES.md). Flag and remove unnecessary wrapper layers, duplicated docs, or unused helpers explicitly.

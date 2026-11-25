# Scaffold and implementation plan

Status is APPROVED for P0 decisions (D06–D11 policy/setup) and Phase P1 (T01) authorization as of 25 November 2026. Phases P2–P5 remain gated on prior phase exits and phase-gate authorization. This file is the complete roadmap and custom local task tracker. It supersedes the earlier suggested `plan/` location. Read [DECISIONS.md](DECISIONS.md) before approving a phase. Read [MODULES.md](MODULES.md) for file ownership and pseudocode.

## Major phases

| Phase | Purpose | Tasks | Exit gate |
|---|---|---|---|
| P0 | Align the source, architecture, and group responsibilities | Planning and decision review | Approve applicable choices, detailed contracts, and the next authorized work. |
| P1 | Scaffold a reproducible static frontend | T01 | Pinned setup, passing type check and contract test, and published engine signatures. |
| P2 | Verify the tokenizer and formal engine | T02–T05 | M1 engine audit and teammate approval. |
| P3 | Build editor, result, playback, stack, and diagram features | T06–T09 | Each owned feature passes its behavior checks against the engine contract. |
| P4 | Integrate one trace-driven workspace | T10 | Complete synchronized workflows and no stale result after edits. |
| P5 | Verify and hand off the classroom release | T11 | M2 release audit, passing release checks, teammate approval, and verified instructions. |

See [developer assignments](../FOR-DEVS.md) for the team phase gate and handoffs. All developers complete the current phase before any developer starts work in the next one.

## Common task contract

T01 (Phase P1) is AUTHORIZED for dispatch on a task branch from origin/dev. Tasks T02–T11 remain PENDING prior phase exits. Model names are routing policies. Verify availability and required skills at dispatch. A task is complete only after its acceptance criteria pass, its reviewer checks the primary artifacts, and its result is integrated at a known revision. Record the command, outcome, revision or file hash, and remaining concerns. Source §13.4 also requires stable-branch integration and demonstration when Git collaboration is established.

Each task starts with per-file pseudocode comments in ASD-STE100 controlled English. Implement only after reviewing the file's input, output, and failure behavior. Keep important concepts after verification. Workhorse code must be readable by a groupmate following the file index.

Use real behavior tests at `tokenize` and `validate`. Direct transition tests are additionally required because R14 is outside the normal UI trace. Keep the engine-first sequence even though later UI tasks supply vertical user workflows.

The directory tree and human-only `<FOLDER_NAME_UPPERCASE>.md` folder guides are scaffolded under `D12`. Per `AGENTS.md`, AI agents strictly ignore `<FOLDER_NAME_UPPERCASE>.md` files unless explicitly instructed to read or update them; update them only on explicit user instruction or during an authorized documentation sync.

## P0 - Planning and approval

- [x] P0.0 Scaffold the directory tree, write per-folder ASD-STE100 `<FOLDER_NAME_UPPERCASE>.md` human guides (preserving `docs/README.md`), and record the strict folder-documentation and AI-ignore rules under `D12` (no code implementation).
- [x] P0.1 Review requirements, contracts, file layout, and task size under D10 (approved 25 November 2026).
- [x] P0.2 Confirm identifiers and editor grammar under D06–D07 (`ID = {a,b,c,d,e}` and source §4 approved 25 November 2026).
- [x] P0.3 Confirm setup choices and human owners under D11 (`npm`, Node `26`, local static demo, and `Dev A`–`Dev D` role slots approved 25 November 2026; exact person-to-letter names pending teammate confirmation).
- [x] P0.4 Obtain the governing proposal or record the outstanding academic claim under D09 (audited v1.0.1 direction ratified; academic-conformance blocker retained 25 November 2026).
- [x] P0.5 Select a limit policy under D08 before limit-dependent UI and release work (measure-first policy with provisional 1,000/1,000 baseline approved 25 November 2026; numeric cap locked after 100-statement measurement).
- [x] P0.6 Record explicit authorization before starting P1 (Phase P1 / `T01` authorized 25 November 2026).

P0 approvals can be staged. An unresolved release limit does not prevent approved tooling work. The proposal discrepancy blocks a claim of academic conformance. It does not authorize a change to the Studio baseline.

## P1 - Reproducible scaffold

### T01 - Scaffold and shared contracts

| Field | Task contract |
|---|---|
| Scope | Prepare Vite, strict TypeScript, and Vitest. Target under one hour. |
| Assigned model | GPT 6.1 Sol High. Dev A owns the handoff. |
| Dependencies | Explicit P1 authorization, D06 identifiers, D10 contracts, and D11 setup and owners. |
| Inputs | Source §§6 and 8, MODULES.md, approved runtime, and verified workhorse skills. |
| File ownership | Package manifest, lockfile, runtime pin, ignore file, Vite and TypeScript configuration, engine/config.ts, engine/types.ts, and contract test. |
| Outputs | Approved constants and domain types. Publish signatures for tokenize, stepTransition, and formatDiagnostic. Distinguish a disabled move, an enabled ε move, and a move into rejection. |
| Acceptance and tests | Install from the lockfile. Run the strict type check and a finite Vitest contract test against the configured identifiers. |
| Completion evidence | Give the team the revision, commands, results, and verified environment. |

## P2 - Formal engine

### T02 - Reference fixture corpus

| Field | Task contract |
|---|---|
| Scope | Transcribe the independent reference inputs and expectations. |
| Assigned model | GPT 6.1 Sol High. |
| Dependencies | T01 contracts and D06–D07. |
| Inputs | Source §10.2 and formal table §3.2. |
| File ownership | src/test/fixtures/golden.ts and parser.ts only. |
| Outputs | G01–G21 and P01–P08, including separate P08 lowercase cases. |
| Acceptance | Every fixture ID maps to the source. Stack order and exact reject rule match the source. Expected values are hand-reviewed and independent of validator output. If D06 or D07 changes corpus assumptions, preserve the source cases and obtain an approved mapping or amended expectations before claiming fixture conformance. |
| Test expectations | Check fixture completeness and unique IDs. Parser counts include both P08 inputs. Golden expectations include status and final stack, plus critical rules where specified. |
| Completion evidence | Fixture-to-source comparison and review record. The fixture set becomes a shared acceptance input. |

- [ ] T02.1 Transcribe transaction fixtures.
- [ ] T02.2 Transcribe parser fixtures and physical-line examples.
- [ ] T02.3 Check all expected rules and stacks with another reader.

### T03 - Whole-source tokenizer

| Field | Task contract |
|---|---|
| Scope | Convert approved editor text to operations or diagnostics. |
| Assigned model | GPT 6.1 Sol High. |
| Dependencies | T01 and D06–D07. T02 is required for final acceptance. |
| Inputs | Source §4, domain contracts, parser fixtures. |
| File ownership | engine/tokenizer.ts, diagnostics.ts, and their adjacent tests. |
| Outputs | Pure tokenizer with complete source-line attribution and the complete source §6.6 diagnostic catalogue. |
| Acceptance | All parse fixtures pass. Any malformed line prevents partial operations from becoming a run. Exact keyword case, finite IDs, LF/CRLF, blank lines, tabs/spaces, and EOF behavior match the approved grammar. |
| Test expectations | P01–P08 plus two adjacent commands, whitespace boundaries, unsupported IDs, and a malformed later line. |
| Completion evidence | Parser test output and diagnostic examples at physical line 4. |

- [ ] T03.1 Write failing notation and line-mapping cases.
- [ ] T03.2 Implement strict parsing.
- [ ] T03.3 Review boundary behavior and run fixtures.

### T04 - Stack and one-step transitions

| Field | Task contract |
|---|---|
| Scope | Implement the partial transition function and bottom-marker invariants. |
| Assigned model | GPT 6.2 Sol High. |
| Dependencies | T01 and approved identifier set. |
| Inputs | Source §3.2, typed configuration and contracts. |
| File ownership | engine/stack.ts, transitions.ts, and their adjacent unit tests. |
| Outputs | One-step rule evaluator that includes R14 and disabled moves. |
| Acceptance | Every one of the 15 cases fires with its specified preconditions. Search cannot cross B or pop Z₀. Duplicate IDs resolve at the nearest match. R14 preserves every legal stack top and consumes only input. |
| Test expectations | Direct rule matrix, disabled ε/input combinations, finite state/top/input determinism check, and immutable stack checks. |
| Completion evidence | Rule-to-test map, finite enumeration results, and reviewed rule implementation. |

- [ ] T04.1 Verify stack primitives.
- [ ] T04.2 Implement normal-state rules.
- [ ] T04.3 Implement ε search and trap rules.
- [ ] T04.4 Check determinism and bottom-marker behavior.

### T05 - Validator, immutable trace, and diagnostics

| Field | Task contract |
|---|---|
| Scope | Drive typed operations through the rules and report a complete run. |
| Assigned model | GPT 6.2 Sol High. |
| Dependencies | Start trace and validator work after T01. Use T03 and T04 for integration and T02 for final acceptance. |
| Inputs | Transition function, golden fixtures, source §§6.2–6.6. |
| File ownership | engine/validator.ts, trace.ts, index.ts, and their adjacent tests. |
| Outputs | Public tokenizer/validator exports, trace events, and rule-aligned rejection details. |
| Acceptance | G01–G21 pass. Every forced ε move is recorded. Empty input is accepted/closed. Open scopes are accepted. Partial pops persist after rejection. Counts and triggering lines match the initiating operation. |
| Test expectations | Full G08/G09/G11/G12 traces, duplicate IDs, repeated rollback, terminal rejection with later input, deterministic repeated runs, and snapshot stability across events/runs. |
| Completion evidence | Golden test results, exact critical traces, coverage report, and public-API integration results. |

- [ ] T05.1 Implement one-operation consumption and ε exhaustion.
- [ ] T05.2 Build snapshots and line-linked diagnostics.
- [ ] T05.3 Verify all fixtures and repeated-run invariants.
- [ ] T05.4 Run M1 reviews from VERIFICATION.md and resolve findings.

## P3 - Independently testable UI features

After M1, Dev A leads a 15-minute handoff before parallel panel work. Publish the approved SimulationFrame and callback types in the store contract. Distinguish frameIndex from event.step. Add only the shared UI primitives the panels use.

### T06 - Enter a sequence and read its result

| Field | Task contract |
|---|---|
| Scope | Build the editor/result workflow and curated example boundary. |
| Assigned model | GPT 6.1 Sol High. |
| Dependencies | M1, D06–D07, and approved catalogue/store props. |
| Inputs | Public engine API, verified samples, Effect instructions for the installed version. |
| File ownership | React and DOM test setup, local Monaco worker configuration, components/editor/SequenceEditor.tsx, results/ResultPanel.tsx, data/examples.json and examples.ts, and adjacent tests. |
| Outputs | Source editor, example selection, line diagnostics, four outcome displays, and Effect Schema catalogue decoder. |
| Acceptance | An integration test can enter input, call the real engine, show the outcome, and focus a diagnostic line. Accepted open scopes show transaction and savepoint counts. A readable text summary is accessible outside Monaco. Bundled data is decoded once. Invalid catalogue data produces a software error. |
| Test expectations | Accepted closed/open with correct counts, rejection, input error, empty source, example descriptions, readable diagnostics, and a summary usable by screen-reader users. A small test host may connect props while T07 is in parallel. |
| Completion evidence | Component tests, catalogue failure check, and editor diagnostic screenshots. |

- [ ] T06.1 Verify Effect guidance and decode sample data.
- [ ] T06.2 Build editor and result components.
- [ ] T06.3 Exercise the input-to-verdict workflow with the real engine.

### T07 - Navigate a completed run

| Field | Task contract |
|---|---|
| Scope | Own run state, frame selection, and playback controls. |
| Assigned model | GPT 6.2 Sol High. |
| Dependencies | M1 and approved controller contract. D08 before final limit enforcement. |
| Inputs | Immutable events, operation lines, and public engine API. |
| File ownership | Used components/ui primitives, stores/simulationStore.ts, trace/PlaybackControls.tsx, and adjacent tests. |
| Outputs | Edit/load/validate and frame-navigation actions, derived selected snapshot, timer lifecycle. |
| Acceptance | Correct N+1 frames, frame 0 for empty input, exact next-statement behavior, bounded seek, and no stale result after edit/load/new run. One timer stops on pause, completion, and teardown. |
| Test expectations | Seek inside ε search, next statement from frame 0 and statement end, reset/previous boundaries, edit during play, new run during play, and unmount cleanup. |
| Completion evidence | Action-level test results and selected-frame examples. |

- [ ] T07.1 Verify frame and statement navigation.
- [ ] T07.2 Add source invalidation and playback lifecycle.
- [ ] T07.3 Test controls with deterministic timers and a real trace.

### T08 - Inspect the stack and transition history

| Field | Task contract |
|---|---|
| Scope | Show the selected snapshot and every recorded event. |
| Assigned model | Gemini 4 Hydrogen High. |
| Dependencies | M1 and approved selected-frame props. |
| Inputs | G08/G12 trace frames and before/after snapshots. |
| File ownership | components/stack/StackView.tsx, trace/TransitionTrace.tsx, and adjacent tests. |
| Outputs | Bottom-to-top stack, visible top marker, selectable event rows, reduced-motion animation. |
| Acceptance | Stack and row selection match every supplied frame. Every ε event remains inspectable. Text explains the selected change. |
| Test expectations | Initial, push, pop, retained target, partial rejection, row seek, keyboard activation, and reduced motion. |
| Completion evidence | Frame comparison tests and representative accessible renders. |

- [ ] T08.1 Render the exact stack order.
- [ ] T08.2 Render event rows and seek callbacks.
- [ ] T08.3 Verify motion and text equivalents.

### T09 - Inspect states and formal rules

| Field | Task contract |
|---|---|
| Scope | Show the automaton diagram and full accessible rule table. |
| Assigned model | Gemini 4 Hydrogen High. |
| Dependencies | M1 and approved identifier set/diagram props. |
| Inputs | Source §3.2 and G08/G12 selected rule/state pairs. |
| File ownership | components/diagram/StateDiagram.tsx, FormalRules.tsx, and adjacent tests. |
| Outputs | React Flow diagram, active rule/state, concrete target label, and 15-case rule reference. |
| Acceptance | Every displayed rule agrees with the source. R14 is visible. A grouped search family shows the concrete active target. A table supplies all edge details. |
| Test expectations | Each rule's metadata, target a/b distinction, rejection highlight, initial accepting state, and keyboard access to the rules. |
| Completion evidence | Rule metadata comparison and readable diagram screenshots. |

- [ ] T09.1 Map all rules to diagram metadata.
- [ ] T09.2 Render active state and concrete search targets.
- [ ] T09.3 Check rule-table accuracy and readability.

T08 and T09 share a routing model but remain disjoint tasks. Run them sequentially if one worker session is available. Combining them is appropriate if review shows their total size fits one context and ownership stays clear.

## P4 - Workspace integration

### T10 - One synchronized Studio workspace

| Field | Task contract |
|---|---|
| Scope | Connect all owned features to one run and one selected frame. |
| Assigned model | GPT 6.2 Sol High. The active lead coordinates integration. |
| Dependencies | T06–T09. D08 before application-limit behavior is finalized. |
| Inputs | Completed component contracts and source §7 screen interactions. |
| File ownership | Dev B owns index.html, main.tsx, app/App.tsx, styles/globals.css, and app integration tests. In one short session, the other owners fix their own panels. |
| Outputs | Responsive workspace with keyboard actions, error paths, and matching editor/stack/diagram/trace frames. |
| Acceptance | Load, validate, step, seek, reset, play/pause, and edit run through the normal app entry. Final verdict is distinct from the current frame. Internal errors surface separately. |
| Test expectations | React mount smoke test, G08 closed workflow, G12 partial rejection, empty run, parse failure after valid lines, edit/load invalidation, and shared-frame agreement. |
| Completion evidence | Integration results, workflow recording or screenshots, and 100-statement navigation measurement. |

- [ ] T10.1 Integrate samples, editor, result, and controller.
- [ ] T10.2 Integrate all selected-frame views.
- [ ] T10.3 Verify responsive layout, keyboard focus, and approved limits.

## P5 - Release and handoff

### T11 - Verified classroom build and documentation

| Field | Task contract |
|---|---|
| Scope | Verify the production workflows and complete human-facing operating instructions. |
| Assigned model | GPT 6.2 Sol High. Human release owner remains pending under D11. |
| Dependencies | T10 and approved limits. Academic conformance claim requires D09. |
| Inputs | Built static app, requirement matrix, approved demo parameters, source §13 and §15. |
| File ownership | Dev D publishes playwright.config.ts and shared helpers first. Dev D owns playback and offline/accessibility specs, USER_GUIDE.md, lint/format config, and authorized CI. Dev C owns valid/rejected specs and PRESENTATION_NOTES.md. Return both guides for Lead integration. |
| Outputs | Browser tests, offline assets check, accessibility record, run instructions, and presenter guide. |
| Acceptance | All release checks in VERIFICATION.md pass. A fresh install produces the demonstrated build. Local production use works with external requests blocked. Teammates can reproduce the five-part demo. Required CI and formal-review PR history identify the stable-branch candidate. Unavailable repository authorization leaves that release requirement open. |
| Test expectations | Production valid/rejected/playback flows, narrow viewport, keyboard/reduced motion, catalogue loading, Monaco workers, and approved cap edges. |
| Completion evidence | Environment/commands, test and coverage results, browser evidence, manual check record, teammate review, and M2 audit reports. |

- [ ] T11.1 Run the full release checklist.
- [ ] T11.2 Verify instructions with a teammate.
- [ ] T11.3 Resolve M2 findings and record the exact candidate revision.
- [ ] T11.4 Obtain the applicable authorization for tagging or publication.

## Readability and workflow gate

At each milestone, ask a reviewer to follow one command from editor to result using the file index. If the path requires repeated jumps through wrappers, identify the layer that can be removed. Report workflow overhead explicitly. Avoid a second task registry, unused folders, duplicated specifications, broad refactors for style alone, and extra infrastructure without an approved requirement.

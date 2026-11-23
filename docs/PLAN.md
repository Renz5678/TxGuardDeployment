# Scaffold and implementation plan

Status is PROPOSED. Current authorization covers planning documents, the directory scaffold, and human-only per-folder `<FOLDER_NAME_UPPERCASE>.md` guides under `D12` only (no application code implementation). This file is the complete roadmap and custom local task tracker. It supersedes the earlier suggested `plan/` location. Read [DECISIONS.md](DECISIONS.md) before approving a phase. Read [MODULES.md](MODULES.md) for file ownership and pseudocode.

## Major phases

| Phase | Purpose | Tasks | Exit gate |
|---|---|---|---|
| P0 | Align the source, architecture, and group responsibilities | Planning and decision review | Approve applicable choices, detailed contracts, and the next authorized work. |
| P1 | Scaffold a reproducible static frontend | T01 | Clean setup, strict checks, test runner, and static build. |
| P2 | Verify the tokenizer and formal engine | T02–T05 | M1 engine audit and teammate approval. |
| P3 | Build editor, result, playback, stack, and diagram features | T06–T09 | Each owned feature passes its behavior checks against the engine contract. |
| P4 | Integrate one trace-driven workspace | T10 | Complete synchronized workflows and no stale result after edits. |
| P5 | Verify and hand off the classroom release | T11 | M2 release audit, passing release checks, teammate approval, and verified instructions. |

```mermaid
flowchart LR
    P0[Approved choices] --> T01[Scaffold and contracts]
    T01 --> T02[Reference fixtures]
    T01 --> T03[Tokenizer]
    T01 --> T04[Transitions]
    T03 --> T05[Validator and trace]
    T04 --> T05
    T02 --> M1[Engine audit]
    T03 --> M1
    T05 --> M1
    M1 --> T06[Editor and result]
    M1 --> T07[Playback]
    M1 --> T08[Stack and trace]
    M1 --> T09[Diagram and rules]
    T06 --> T10[Workspace integration]
    T07 --> T10
    T08 --> T10
    T09 --> T10
    T10 --> T11[Release verification]
    T11 --> M2[Release audit and handoff]
```

T02–T04 can run in parallel after the contracts are approved. T05 needs T03 for the diagnostic catalogue and T04 for transitions. M1 requires the complete fixture/parser/engine integration. T06–T09 can run in parallel after M1. Limit active workers to the available disjoint tasks. One writer owns each shared file.

## Common task contract

Every task below is PENDING. Model names are routing policies. Verify availability and required skills at dispatch. A task is complete only after its acceptance criteria pass, its reviewer checks the primary artifacts, and its result is integrated at a known revision. Record the command, outcome, revision or file hash, and remaining concerns. Source §13.4 also requires stable-branch integration and demonstration when Git collaboration is established.

Each task starts with per-file pseudocode comments in ASD-STE100 controlled English. Implement only after reviewing the file's input, output, and failure behavior. Keep important concepts after verification. Workhorse code must be readable by a groupmate following the file index.

Use real behavior tests at `tokenize` and `validate`. Direct transition tests are additionally required because R14 is outside the normal UI trace. Keep the engine-first sequence even though later UI tasks supply vertical user workflows.

The directory tree and human-only `<FOLDER_NAME_UPPERCASE>.md` folder guides are scaffolded under `D12`. Per `AGENTS.md`, AI agents strictly ignore `<FOLDER_NAME_UPPERCASE>.md` files unless explicitly instructed to read or update them; update them only on explicit user instruction or during an authorized documentation sync.

## P0 - Planning and approval

- [x] P0.0 Scaffold the directory tree, write per-folder ASD-STE100 `<FOLDER_NAME_UPPERCASE>.md` human guides (preserving `docs/README.md`), and record the strict folder-documentation and AI-ignore rules under `D12` (no code implementation).
- [ ] P0.1 Review requirements, contracts, file layout, and task size under D10.
- [ ] P0.2 Confirm identifiers and editor grammar under D06–D07.
- [ ] P0.3 Confirm setup choices and human owners under D11.
- [ ] P0.4 Obtain the governing proposal or record the outstanding academic claim under D09.
- [ ] P0.5 Select a limit policy under D08 before limit-dependent UI and release work.
- [ ] P0.6 Record explicit authorization before starting P1.

P0 approvals can be staged. An unresolved release limit does not prevent approved tooling work. The proposal discrepancy blocks a claim of academic conformance. It does not authorize a change to the Studio baseline.

## P1 - Reproducible scaffold

### T01 - Scaffold and shared contracts

| Field | Task contract |
|---|---|
| Scope | Create the minimal React/Vite/strict TypeScript shell and agreed domain contracts. |
| Assigned model | GPT 6.1 Sol High. Lead reviews contract decisions. |
| Dependencies | P1 implementation authorization, D10, and setup choices in D11. D06 is required before final identifier constants. |
| Inputs | Source §§6, 8 and MODULES.md. Installed skill instructions and compatible official setup guidance. |
| File ownership | Root application/tool configuration, main.tsx, initial App.tsx, App.test.tsx and globals.css shell, engine/types.ts and config.ts, test/setup.ts. CI configuration follows host authorization. |
| Outputs | Static shell, one lockfile, pinned runtime, required scripts, and typed engine contracts. |
| Acceptance | Fresh install, strict type check, lint, formatting, and production build succeed. Test runner executes a real application-mount smoke check. Browser resources load locally. CI runs on PRs once the repository host is approved. No unneeded template/demo features remain. |
| Test expectations | One mount smoke test. Verify scripts use finite test runs for CI. No automaton behavior is claimed. |
| Completion evidence | Commands and output, dependency/runtime versions, reviewed contract diff, shell screenshot, and installed skill receipts. |

- [ ] T01.1 Check the locked toolchain and all required skills.
- [ ] T01.2 Create the shell and owned configuration.
- [ ] T01.3 Define contracts and review index/line conventions.
- [ ] T01.4 Verify setup and return actual run instructions to the Lead or Vice for docs/README.md.
- [ ] T01.5 After explicit repository authorization, Argon coordinates Git setup and the approved stable/PR workflow. T01's workhorse supplies CI configuration. Record passing PR checks and engine review history. Until then, repository delivery remains an open release requirement.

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
| Dependencies | T01, T03, and T04. T02 is required for final integrated acceptance. |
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

### T06 - Enter a sequence and read its result

| Field | Task contract |
|---|---|
| Scope | Build the editor/result workflow and curated example boundary. |
| Assigned model | GPT 6.1 Sol High. |
| Dependencies | M1, D06–D07, and approved catalogue/store props. |
| Inputs | Public engine API, verified samples, Effect instructions for the installed version. |
| File ownership | components/editor/SequenceEditor.tsx, results/ResultPanel.tsx, data/examples.json and examples.ts, and adjacent tests. |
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
| File ownership | stores/simulationStore.ts, trace/PlaybackControls.tsx, and adjacent tests. |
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
| Assigned model | GPT 6.2 Sol High. Argon coordinates integration. |
| Dependencies | T06–T09. D08 before application-limit behavior is finalized. |
| Inputs | Completed component contracts and source §7 screen interactions. |
| File ownership | app/App.tsx, styles/globals.css, app integration tests, and used components/ui primitives. |
| Outputs | Responsive workspace with keyboard actions, error paths, and matching editor/stack/diagram/trace frames. |
| Acceptance | Load, validate, step, seek, reset, play/pause, and edit run through the normal app entry. Final verdict is distinct from the current frame. Internal errors surface separately. |
| Test expectations | G08 closed workflow, G12 partial rejection, empty run, parse failure after valid lines, edit/load invalidation, and shared-frame agreement. |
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
| File ownership | e2e/*.spec.ts, release test and authorized CI configuration, docs/USER_GUIDE.md and PRESENTATION_NOTES.md through Lead integration. |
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

# Planned file contracts and pseudocode

All planned directories and their human-only `<FOLDER_NAME_UPPERCASE>.md` folder guides are SCAFFOLDED under D12. Every application, test, and configuration file below remains PLANNED. Create a code, test, or config file only when its task is authorized under D10 and D11. Read source §6.2 for the trace field definitions.

## Proposed layout

```text
TxGuard/
  TXGUARD.md                    Human-only root folder guide
  FOR-DEVS.md                   Standalone 4-dev task delegation and dependency guide (D13)
  AGENTS.md
  TxGuard_Studio_Source_of_Truth_Audited.md
  docs/                         Durable specifications and evidence
    DOCS.md                     Human-only docs folder guide
    README.md                   Central documentation reading order
  brain/
    BRAIN.md                    Human-only brain folder guide
    PHASE.md                    Current phase only
    TRACKER.md                  Latest verified checkpoint
  output/                       Team discussion artifacts
    OUTPUT.md                   Human-only output folder guide
    pdf/                        Existing group brief
      PDF.md                    Human-only pdf folder guide
  index.html
  package.json
  package-lock.json             If npm is approved
  .nvmrc
  .gitignore
  tsconfig.json
  tsconfig.app.json
  tsconfig.node.json
  vite.config.ts
  eslint.config.js
  .prettierrc.json
  playwright.config.ts
  README.md                     Planned repository install/demo instructions (T01/T11)
  .github/workflows/ci.yml       Conditional on an approved GitHub repository
  src/
    SRC.md                      Human-only src folder guide
    main.tsx
    app/
      APP.md                    Human-only app folder guide
      App.tsx
      App.test.tsx
    styles/
      STYLES.md                 Human-only styles folder guide
      globals.css
    engine/
      ENGINE.md                 Human-only engine folder guide
      config.ts
      types.ts
      tokenizer.ts
      stack.ts
      transitions.ts
      validator.ts
      trace.ts
      diagnostics.ts
      index.ts
    stores/
      STORES.md                 Human-only stores folder guide
      simulationStore.ts
    data/
      DATA.md                   Human-only data folder guide
      examples.json
      examples.ts
    components/
      COMPONENTS.md             Human-only components folder guide
      editor/
        EDITOR.md               Human-only editor folder guide
        SequenceEditor.tsx
      results/
        RESULTS.md              Human-only results folder guide
        ResultPanel.tsx
      trace/
        TRACE.md                Human-only trace folder guide
        PlaybackControls.tsx
        TransitionTrace.tsx
      stack/
        STACK.md                Human-only stack folder guide
        StackView.tsx
      diagram/
        DIAGRAM.md              Human-only diagram folder guide
        StateDiagram.tsx
        FormalRules.tsx
      ui/                       Used shadcn primitives only
        UI.md                   Human-only ui folder guide
    test/
      TEST.md                   Human-only test folder guide
      setup.ts
      fixtures/
        FIXTURES.md             Human-only fixtures folder guide
        golden.ts
        parser.ts
  e2e/
    E2E.md                      Human-only e2e folder guide
    valid-sequence.spec.ts
    rejected-sequence.spec.ts
    playback.spec.ts
    offline-accessibility.spec.ts
```

Place unit and component tests next to their target files. Use the suffix `.test.ts` or `.test.tsx`. Exact Vite template support files can follow the approved, locked template. Record any added file in this index. A CI workflow is planned only after a Git host and its authorization are established.

## Strict per-folder `<FOLDER_NAME_UPPERCASE>.md` rule

Under [AGENTS.md](../AGENTS.md) and `D12` in [DECISIONS.md](DECISIONS.md), every tracked project folder maintains a `<FOLDER_NAME_UPPERCASE>.md` guide named after that folder's own basename in capital letters, written in ASD-STE100 controlled English for human readers (`TXGUARD.md`, `brain/BRAIN.md`, `docs/DOCS.md`, `src/SRC.md`, and peers). Exclude generated, dependency, VCS, and unapproved host folders (`.git/`, `node_modules/`, `dist/`, `coverage/`, `playwright-report/`, `test-results/`, and conditional `.github/`). Keep `docs/README.md` as the concise documentation index.

Each folder guide contains four required sections (`## Purpose`, `## Files in this folder` plus `## Subfolders` where applicable, `## Connections to outside folders`, and `## Workflow pseudocode (ASD-STE100)`). AI agents strictly ignore `<FOLDER_NAME_UPPERCASE>.md` guides by default unless explicitly instructed by the user, saving context tokens. Update them only on explicit user instruction or during an authorized documentation sync.

## Domain and engine contracts

### config.ts and types.ts — T01, then parameter changes through the Lead

`config.ts` defines the approved finite identifiers. It contains compiled constants. Application limits belong with presentation configuration when D08 is approved. `types.ts` defines the operation, state, stack, rule, event, parse outcome, and result contracts. Include callable contracts for `tokenize`, `stepTransition`, and `formatDiagnostic`. It imports no presentation or schema library.

Pseudocode for the future file comments follows.

```text
config.ts
  Define the approved finite identifiers.
  Export the identifier values for parsing and display.

types.ts
  Define a distinct variant for each operation, state, and stack symbol.
  Require an identifier on each named operation and search state.
  Define accepted and rejected result variants.
  Define one event record for each transition.
```

Use source §6.2 field names. Preserve `Operation.index` as zero-based, `TransitionEvent.step` as one-based, and `line` as a one-based physical source line. The parse outcome has either operations or diagnostics. The result has either accepted closure or rejection detail. Keep readonly arrays and records. Use the simplest type that makes access safe. Add semantic branding only where it prevents a concrete mismatch.

### tokenizer.ts — T03

Input is a source string. Output is `ParseOutcome`. Dependencies are config and domain types. The tokenizer owns command recognition and identifier membership.

```text
Split the source into physical lines.
Remove approved surrounding spaces and tabs from each line.
Skip blank lines.
Match one complete command on each remaining line.
Check each named identifier against the finite set.
Record the raw line, physical line number, and operation index.
Return diagnostics if any line fails.
Otherwise, return all operations.
```

Preserve the original line in `raw`. Support LF/CRLF and EOF without a trailing newline if D07 approves the baseline. Use exact matching. Do not broaden horizontal whitespace through an unrestricted trim rule. Error messages use the diagnostic catalogue. A parse failure prevents a partially valid run.

### stack.ts — T04

Inputs are readonly symbols and a stack action. Outputs are the top symbol or a fresh stack. Keep the stack shape nonempty by construction or verified initialization. Helpers implement only operations that callers need.

```text
Create the initial stack with Z₀ at its bottom.
Read the rightmost symbol as the top.
Return a fresh array for a push or pop.
Keep Z₀ as the bottom symbol in every result.
```

Tests verify that only authorized rules remove B or S(x). Avoid repeating defensive checks inside every trusted helper. An impossible internal call is a software defect.

### transitions.ts — T04

Input is a configuration plus an operation or ε. Output is one enabled transition, or a distinct disabled result. The transition contains rule, next state, next stack, and consumed-input status. Dependencies are domain types and stack operations.

```text
Read the current state and stack top.
Select the matching case from R1–R14.
Return disabled when the partial function has no enabled move.
Apply the selected stack action.
Return its rule and next configuration.
```

Normal states accept input moves. Search states accept only ε moves. R14 accepts real input in qreject and preserves the stack. It has no ε move. Parameterize the search state by the concrete target. Keep rule selection direct enough to compare with source §3.2.

### validator.ts — T05

Input is readonly typed operations. Output is a complete `ValidationResult`. Dependencies are transitions, trace, and diagnostics.

```text
Start in q₀ with [Z₀] and an empty event list.
For each operation, apply one input transition.
Record the event and count the consumed input.
While a search state is active, apply and record one ε transition.
Use the initiating operation line for each ε event.
Return immediately when a transition reaches qreject.
After all operations, report acceptance in q₀.
Report CLOSED for [Z₀] and OPEN_SCOPES for a larger stack.
```

A missing enabled transition on reachable well-typed input is a software error. Count the initiating rejected operation in `processedInputCount`, including a search that later rejects on ε. Preserve partial pops. Every run starts with fresh state.

### trace.ts — T05

Input is one completed transition and its initiating operation. Output is an immutable `TransitionEvent`. This module records engine results and does not select rules.

```text
Capture the before and after state and stack.
Assign the next one-based step number.
Set input to the operation for an input move.
Set input to null for an ε move.
Attach the initiating physical line and explanation code.
Keep all recorded values stable after later transitions.
```

### diagnostics.ts — T03, and index.ts — T05

`diagnostics.ts` maps codes to messages from source §6.6. T03 owns the complete catalogue so both parser and validator callers can use it. Named operations supply identifiers to the display formatter. `index.ts` exports the public tokenizer, validator, and domain contracts. Export the transition function for direct rule tests. Keep implementation-specific helpers private unless a caller requires them.

```text
diagnostics.ts
  Match the diagnostic code.
  Return a short message with the required context.

index.ts
  Export the approved public engine functions and types.
```

## Controller and presentation contracts

### simulationStore.ts — T07

Inputs are editor actions and engine results. State contains source, current diagnostics or run outcome, selected frame, and playback mode. It exposes validate, edit/load, seek, next transition, next statement, previous, reset, and play/pause actions. Derive displayed state and stack from the selected frame. Keep one authoritative result and event list.

```text
On edit or example load, stop playback and clear the old run.
On validate, check the approved application limits and tokenize the source.
If parsing succeeds, call the validator and select frame 0.
On seek, select a frame within the current run.
On next statement, find the end of the relevant triggering line group.
On play, advance with one timer until pause or the final frame.
On reset, select frame 0 and preserve the source.
```

The application owns the playback timer lifecycle. Keep timer resources outside immutable trace data. A frame selector can remain in this file. Extract a separate abstraction only if concrete callers need it. Source change, new validation, pause, unmount, and final frame all stop the timer.

### examples.json and examples.ts — T06

The JSON catalogue contains only sample ID, title, source text, and teaching category. It contains no authoritative acceptance logic. `examples.ts` owns an Effect Schema for that shape, derives its catalogue type, and decodes the bundled JSON once. Decode failure is a software configuration error. Tests run each sample through the real engine and compare its description with the corresponding golden case.

```text
examples.json
  List the curated accepted, rejected, and nested-boundary samples.

examples.ts
  Define the catalogue schema.
  Decode the imported JSON as external data.
  Return the typed catalogue or a software configuration failure.
```

Keep a–e sample data gated on D06. If the loader API changes with the locked Effect version, update this contract before dependent work.

### Component files

All components use props or the agreed store selectors. Reuse the current selected frame. Domain verdicts come from the engine result.

| File and owner | Input and output | File-comment pseudocode |
|---|---|---|
| SequenceEditor.tsx, T06 | Source, diagnostics, triggering line, edit and focus actions → Monaco editor and readable help | Display the source. Report edits. Mark physical lines. Display the approved notation and identifiers. Provide an accessible text summary outside Monaco. |
| ResultPanel.tsx, T06 | Run outcome or input/software/limit feedback → readable status | Display the overall result. Show the rejecting rule, line, reason, and final stack when required. For accepted open scopes, show informational counts of open boundaries and savepoints. |
| PlaybackControls.tsx, T07 | Selected frame, last frame, playback mode, actions → controls | Display frame progress. Enable valid actions. Stop at each boundary. Expose keyboard-accessible buttons. |
| StackView.tsx, T08 | Current snapshot and prior snapshot → stack display | Display symbols bottom-to-top. Mark the rightmost top. Derive push/pop motion from the snapshots. Respect reduced motion. |
| TransitionTrace.tsx, T08 | Events, selected frame, seek action → trace rows | Display one row per event. Mark input and ε moves. Select the exact event frame when a row is activated. |
| StateDiagram.tsx, T09 | Finite IDs, selected state, selected rule → React Flow diagram | Display the model states and rules. Show concrete search targets. Highlight the selected state and rule. Include the R14 trap. |
| FormalRules.tsx, T09 | Static model reference → accessible rule table | Display all 15 labeled cases. Explain the symbols and acceptance condition. |
| App.tsx, T10 | Catalogue, store actions, selected frame → complete responsive workspace | Connect the editor and controls. Pass the same frame to all run views. Display software errors. Dispose playback on unmount. |
| main.tsx, T10 | Root element → mounted application | Mount the React app and styles. |
| globals.css, T10 | Approved visual tokens → responsive styles | Define readable layout, focus, contrast, and reduced-motion styles. |

Use qRB(x) and qRL(x) as parameterized families in a grouped diagram if this is clearer. List the finite expansion and show the active concrete identifier. A grouped edge must retain exact rule IDs in the rule table. This is presentation grouping only.

## Tests and tooling

| File group | Owner | Responsibility and pseudocode |
|---|---|---|
| test/setup.ts | T06 | Configure DOM test matchers. Restore test resources after each case. |
| app/App.test.tsx | T10 | Mount the shell first. Verify integrated workflows when T10 connects the panels. |
| fixtures/golden.ts and parser.ts | T02 | Transcribe source G01–G21 and P01–P08. Keep expected results independent of the engine. Split P08 into two cases. |
| Engine *.test.ts | T03–T05 | Call the public operation boundary or direct transition function. Assert result, rule, state, stack, line, and event order. Check disabled moves and invariants. |
| Store and component tests | T06–T09 | Drive real actions. Assert observable state and rendered text. Use deterministic timers only for playback timing. |
| valid-sequence.spec.ts | T11 | Load G08. Validate. Inspect the closed result and synchronized final frame. |
| rejected-sequence.spec.ts | T11 | Run G06 and G12. Inspect line, rule, and partial-pop stack. |
| playback.spec.ts | T11 | Seek ε frames and statements. Edit during playback. Verify stale data clears. |
| offline-accessibility.spec.ts | T11 | Serve the production build. Block external requests. Check keyboard paths, reduced motion, and a narrow viewport. Record manual checks separately. |
| package.json and lockfile | T01 | Declare approved dependencies and the source §8.4 script names. Run finite tests in CI. Lock exact resolved versions. |
| tsconfig*.json, vite.config.ts | T01, then T06 | Enable strict TypeScript and configure Vitest at T01. Configure React and local Monaco workers at T06. |
| eslint.config.js and .prettierrc.json | T11b | Check code and formatting without silent rewrites during verification. |
| playwright.config.ts and shared E2E helpers | T11b | Start the appropriate local server. Run the smoke flows against the production build at release. |
| index.html | T10 | Supply the document language, title, viewport, and app root. |
| .nvmrc and .gitignore | T01 | Pin the approved compatible Node major. Exclude generated build/test artifacts and installed dependencies. |
| .github/workflows/ci.yml | Dev D after host approval, finalized in T11b | Install from the lockfile. Run type, lint, formatting, unit, integration, and build checks on PRs. Run the release browser checks against the static build. Use the approved host equivalent if GitHub is not selected. |

## Documentation during implementation

T01 returns actual install and script commands to the Lead or Vice for documentation integration. Each task updates its contract through the Lead or Vice if its implementation changes the plan. T11 drafts `docs/USER_GUIDE.md` and `docs/PRESENTATION_NOTES.md` from verified behavior and returns them for central integration. Keep audit evidence under headings in VERIFICATION.md until report size justifies a linked file. Add verified bugs and lessons to DEBUGGING.md.

Use comments to explain B-boundary isolation, ε ordering, immutable snapshots, or timer disposal when code alone is insufficient. Remove draft pseudocode that merely restates final code. The task evidence must show that the pseudocode preceded implementation and that the final comments remain concise.

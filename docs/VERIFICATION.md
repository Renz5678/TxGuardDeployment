# Verification and audit plan

Status is PLANNED. No application check has run. Every implementation evidence field starts as pending. Requirements are in [REQUIREMENTS.md](REQUIREMENTS.md). Task ownership is in [PLAN.md](PLAN.md).

## Primary test boundaries

Run most correctness checks through `tokenize` and `validate`. Add direct transition tests for the complete partial function, including R14. Component tests exercise real engine results. Browser tests use the real built app. Avoid mocks of the engine.

Write a failing behavior test before nontrivial logic under UB-mode. Confirm that it fails for the expected reason. Implement the smallest readable solution, then run relevant checks. A test must check externally meaningful behavior or a formal invariant.

## Direct transition coverage

| Cases | Minimum direct evidence |
|---|---|
| R1 | Push B from every legal top in q₀. |
| R2a | Push S(x) above B and above S(y). |
| R2b | Reject SAVE(x) on Z₀ without changing the stack. |
| R3 | Pop B on COMMIT. |
| R4, R5 | Reject COMMIT on S(y) and on Z₀. |
| R6, R7 | Consume the named operation and enter the correct target-specific search state without a pop. |
| R8, R9 | Retain the matching rollback target or pop a newer, different savepoint. |
| R10, R11 | Remove the release target or pop a newer, different savepoint. |
| R12, R13 | Reject at B and Z₀. Preserve the stack at that move. |
| R14 | For every symbol in Σ and every top in Γ, stay in qreject, consume the symbol, and keep the complete stack. No ε move is enabled. |

Enumerate finite state/top/input combinations for the approved ID set. Check at most one applicable rule per combination. Where ε is enabled, input must be disabled. Check that q₀ and qreject have no ε move. Keep undefined moves distinct from a rejection event. The transition function remains partial.

## Golden corpus and parser corpus

Use the exact G01–G21 and P01–P08 inputs and expectations from source §10.2. T02 transcribes them independently. P08 contains two separate inputs, `begin` and `SAVE(A)`. Keep the group count as eight fixture groups. Do not change an expectation to fit the implementation.

If D06 or D07 changes a corpus assumption, preserve the original corpus as a source reference. Record the affected case IDs, old/new inputs or expectations, reason, and explicit approval. A different identifier set needs a finite mapping for names used in the golden corpus. Parser cases such as SAVE(z) and COMMIT; need revised expectations if the approved alphabet or grammar admits them. Link the amended cases to the originals and disclose the change in coverage claims.

Verify full events for G08, G09, G11, and G12. Include state, stack, rule, consumed-input count, triggering physical line, and contiguous one-based step. G11 and G12 must retain partial pops. G14 and G21 check nearest duplicate names. G01 renders only frame 0.

Add parser checks for LF/CRLF, EOF without a newline, blank lines, spaces/tabs, exact case, and malformed input after a valid prefix. Gate final expectations on D06–D07. Include a literal markup string and verify safe text rendering.

## Invariants and acceptance

- Z₀ remains at index 0 and occurs once in every reachable snapshot.
- Stack symbols and search targets belong to the configured finite alphabet.
- Searches pop only savepoints and cannot cross B.
- Resolve forced ε moves before consuming another operation.
- Identical typed input produces the same ordered trace and verdict.
- Earlier snapshots remain unchanged after later events and new runs.
- Every accepted run consumes all operations and ends in q₀.
- Accepted open scopes remain a successful outcome.
- Rejection cannot recover to acceptance. Normal validation ends at the first rejecting event.
- Each search iteration either pops a savepoint or exits its search state. Repeated rollback to the same top target terminates without requiring a pop.

Golden fixtures plus direct finite rule enumeration provide implementation evidence. They do not justify an unrestricted mathematical proof claim. Record any formal argument separately with its definitions and assumptions.

## UI and lifecycle checks

1. Validate empty input and inspect frame 0.
2. Load G08 and step through R6, R9, R8 and the release path separately.
3. Seek to a row and compare the editor line, state, rule, and stack across all panels.
4. Use Next Statement from frame 0, inside an ε search, at a statement end, and at the final frame.
5. Use Previous and Reset after a destructive rejecting search.
6. Edit or load a sample during playback. Verify the timer stops and stale results disappear.
7. Start another run during playback. Verify that no old timer advances the new run.
8. Navigate a 100-statement trace and record responsiveness and memory observations.
9. Trigger an internal test failure or invalid catalogue. Verify the software-error path stays distinct from a formal verdict.
10. Validate G15 and verify one open transaction and one open savepoint are shown as informational counts. Verify a readable summary outside Monaco is available to screen-reader users.

## Release checks

| Check | Required evidence |
|---|---|
| Unit | Tokenizer, stack, direct rules including R14, and result variants pass. |
| Engine integration | All golden sequences and critical event traces pass. |
| UI integration | Real editor/engine/result and synchronized-frame flows pass. |
| E2E | Valid, rejected, playback, edit invalidation, and narrow-viewport flows pass against the production build. |
| Types and lint | Strict TypeScript, ESLint, and formatting checks pass. |
| Build | Fresh install from the lockfile and static production build pass. |
| CI | The approved repository host runs required checks on PRs. Until host authorization, record CI as unverified and retain the local command evidence. |
| Collaboration | Formal engine review is recorded in PR history. Stable-branch integration, passing CI, and teammate approval identify the demonstrated candidate. Missing repository evidence leaves the source §13 release requirement open. |
| Coverage | 100% formal rule coverage. Target at least 95% engine branch coverage. Explain any branch exclusion with evidence and review. |
| Accessibility | Keyboard-only primary actions, visible focus, labels, status announcements, contrast, readable diagnostics, and reduced motion pass automated checks and recorded manual review. |
| Offline | Serve the production directory on localhost. Block external network requests. Verify editor workers, samples, rules, styles, and playback. |
| Limits | Test just below, at, and above each approved cap. Display application-limit feedback without a false DPDA rejection. |
| Documentation | A teammate follows the exact install/demo instructions and can explain G08, G06, G12, and G15. |
| Folder docs | Every tracked project folder contains `<FOLDER_NAME_UPPERCASE>.md` with Purpose, Files, Connections, and ASD-STE100 pseudocode (`docs/README.md` remains the doc index), zero broken Markdown links, and `AGENTS.md` enforces the strict AI-ignore rule. |
| Delegation docs | `FOR-DEVS.md` matches `docs/PLAN.md` start and completion conditions, zero broken links, and `AGENTS.md` enforces the strict cross-developer dependency warning rule. |

Planned script names follow source §8.4. Use `dev`, `build`, `preview`, `lint`, `format:check`, `test`, `test:coverage`, and `test:e2e`. `build` includes strict type checking. Define any standalone type-check script during approved setup. Exact commands are recorded after they run.

Use the approved package manager. An example command is not evidence of execution. Record the runtime, lockfile revision, OS/browser, command, exit result, timestamp, and relevant artifact. When Git is unavailable, use exact file hashes and disclose the limitation. Once Git exists, reviews and test logs must identify the same candidate revision.

## Two-stage audits

M1 follows the complete engine integration. M2 follows the release candidate. Neon and Astra inspect the same artifacts. A new patch requires affected checks and finding verification again.

### Audit 1 - Neon

Compare implementation, requirements, approved decisions, file contracts, and tests with the source. Inspect primary code and execute or inspect the relevant checks. Review integration, lifecycle behavior, and task ownership. Report blockers and missing evidence.

### Audit 2 - Astra

Independently inspect the implementation and primary test artifacts. Check whether Neon's findings are accurate and complete. Look for missed defects, unsupported conclusions, missing tests, and unresolved risks. Record agreement or disagreement with evidence. Identify the actual Astra model and environment used. Another model's review must not be presented as an Astra audit.

### Findings and pass criteria

Each finding records severity, requirement/rule, candidate revision, affected file and line, observed behavior, reproduction steps when applicable, expected behavior, remediation, owner, and recheck evidence.

- Critical findings affect formal verdicts, data/trace consistency, required operation, or a release-blocking requirement.
- Major findings break a required user workflow, accessibility path, or reproducibility claim.
- Minor findings affect localized clarity or presentation without invalidating required behavior.

Classify each concern as a verified defect, unverified requirement, or anticipated risk. Critical unresolved findings and unverified critical requirements block completion. Any open release blocker from source §13 blocks release. Retain teammate approval. Agreement between agents alone does not establish a pass.

### Workflow overhead review

At both audits, report unnecessary abstractions, duplicated task/doc stores, excessive agent handoffs, and checks with no requirement or defect rationale. Recommend deletion or consolidation with its effect on correctness. Candidates include an Effect runtime around pure transitions, multiple state stores, and redundant full audits per small task. Keep a full audit report only at M1 and M2.

## Evidence index

| Checkpoint | Evidence | Status |
|---|---|---|
| Planning files | Local Markdown/link/task checks, bounded brain state, and baseline SHA-256 on 23 November 2026 | Passed. P0 exited on 25 November 2026; D06–D11 policy/setup and Phase P1 authorized. |
| Folder scaffold (D12) | 21-folder coverage with `<FOLDER_NAME_UPPERCASE>.md` guides, preserved `docs/README.md`, zero code/config files, local link and anchor check, style check, strict AI-ignore rule check, and preserved source SHA-256 on 23 November 2026 | Passed. Phase P1 (T01) authorized on 25 November 2026. |
| Delegation and dependency guide (D13) | `FOR-DEVS.md` completeness (4 devs, 12 task units, tags, Mermaid graph), zero broken links/anchors, strict cross-dev warning rule in `AGENTS.md` and `docs/WORKFLOW.md`, and preserved source SHA-256 on 23 November 2026 | Passed. Phase P1 (T01) authorized on 25 November 2026. |
| M1 engine | Candidate revision, rules, fixtures, coverage, Neon report, Astra report, teammate approval | Pending implementation |
| M2 release | Production build, full checks, offline/accessibility record, audits, teammate approval | Pending implementation |

## Planning review record - 23 November 2026

A separate GPT 6.2 Sol High reviewer inspected the planning package. It reported five issues. The Lead session checked and corrected repository-delivery gates, fixture mapping for changed parameters, smoke-test/document ownership, the scope of Effect approval, and explicit open-scope/accessibility checks. These corrections are planning changes. This review is separate from the future Neon/Astra milestone audits.

Local checks verified Markdown links and fences, all 11 task contracts and required fields, task/decision references, and the tracker limits. The preserved source SHA-256 is `debfc3ad5f0813875ad1e387d203842599ec3ee1f559d37d743ab73395a129d1`. Application source, package manifests, and installed dependencies are absent. Runtime behavior, workhorse activation, CI, and certified ASD-STE100 compliance remain unverified.

## Folder scaffold verification record - 23 November 2026

Under `D12`, the 21-folder project structure holds ASD-STE100 `<FOLDER_NAME_UPPERCASE>.md` human guides (`TXGUARD.md`, `brain/BRAIN.md`, `docs/DOCS.md`, `src/SRC.md`, and peers), with `docs/README.md` preserved as the documentation index and zero implementation files. Automated checks verified zero non-`.md`/`.pdf` files outside hidden directories, 21 of 21 expected folders with `<FOLDER_NAME_UPPERCASE>.md` (`## Purpose`, `## Files in this folder`, `## Connections to outside folders`, `## Workflow pseudocode (ASD-STE100)`, fenced `text` blocks, and `## Subfolders` where required), zero stray `README.md` files outside `docs/README.md`, zero broken local Markdown links or anchors across the repository, zero em dashes or curly quotes in the 21 guides and `docs/README.md`, strict AI-ignore rule coverage in `AGENTS.md` and planning docs, bounded `brain/TRACKER.md` size, and preserved audited source SHA-256 `debfc3ad5f0813875ad1e387d203842599ec3ee1f559d37d743ab73395a129d1`. Certified ASD-STE100 compliance is not claimed.

## Developer delegation verification record - 23 November 2026

The original D13 check covered the guide as first published. That version defined the equal-difficulty 4-developer assignment (`Dev A` through `Dev D`), overlapping-dependency grouping, tagged dependencies (`[INDEPENDENT-TASK]`, `[INDEPENDENT-IN-WAVE]`, `[SAME-DEV-DEP]`, `[CROSS-DEV-DEP]`, `[DECISION-GATE]`), per-task prerequisite breakdowns, developer handoff checklists, and a Mermaid dependency graph without modifying `docs/PLAN.md`. Automated checks verified zero non-`.md`/`.pdf` files outside hidden directories, intact 21 `<FOLDER_NAME_UPPERCASE>.md` guides, zero broken local Markdown links or anchors across the repository, zero em dashes or curly quotes in `FOR-DEVS.md`, strict cross-developer warning rule coverage in `AGENTS.md`, `docs/WORKFLOW.md`, `docs/DECISIONS.md`, and `FOR-DEVS.md`, bounded `brain/TRACKER.md` size, and preserved audited source SHA-256 `debfc3ad5f0813875ad1e387d203842599ec3ee1f559d37d743ab73395a129d1`.

## P0 exit approval record - 25 November 2026

On 25 November 2026, the user approved all pending P0 recommendations and authorized Phase P1 (`T01`) on `dev`:

- `D06`, `D07`, and `D10` approved (`ID = {a,b,c,d,e}`, audited source §4 exact grammar, and `docs/MODULES.md` / `docs/PLAN.md` contracts).
- `D08` approved as a measure-first limit policy using `1,000` statements and `1,000` stack entries as a provisional baseline until 100-statement navigation is measured.
- `D09` ratified audited v1.0.1 TypeScript rules for implementation while retaining the academic-conformance blocker pending instructor review of the 17-page proposal PDF before final grading.
- `D11` approved `npm` (`package-lock.json`), Node `26` in `.nvmrc`, and a local static classroom demo alongside the existing GitHub `dev`/`main` PR workflow. Teammate name-to-letter mapping (`Castillo`, `Carag`, `Garcia`, `Tanting` -> `Dev A`–`Dev D`) and Vite/Vitest/Playwright compatibility on Node `26` remain to confirm in `T01`.
- Local runtime check recorded `node v26.0.0` (`/opt/homebrew/bin/node`) and `npm 11.12.1`.
- Preserved audited source SHA-256 `debfc3ad5f0813875ad1e387d203842599ec3ee1f559d37d743ab73395a129d1`, bounded `brain/TRACKER.md` size, and zero broken local Markdown links across updated docs.

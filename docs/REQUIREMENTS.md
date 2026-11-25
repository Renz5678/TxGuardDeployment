# Requirements and traceability

Status is PLANNED. Source references below refer to audited v1.0.1. Decision status is in [DECISIONS.md](DECISIONS.md). Evidence is pending for every implementation requirement.

## Formal model

`M = (Q, Σ, Γ, δ, q₀, Z₀, F)` with a predefined finite `ID`.

- `Q = {q₀, qreject} ∪ {qRB(x), qRL(x) : x ∈ ID}`.
- `Σ = {BEGIN, COMMIT} ∪ {SAVE(x), RELEASE(x), ROLLBACK(x) : x ∈ ID}`.
- `Γ = {Z₀, B} ∪ {S(x) : x ∈ ID}`.
- `δ` is the partial transition function in source §3.2.
- The start state is `q₀`. The bottom symbol is `Z₀`. `F = {q₀}`.
- The stack is bottom-to-top. The rightmost symbol is the top.

The canonical transition table stays in the source. R1–R14 contain 15 labeled cases because R2 has cases R2a and R2b. The verification plan maps every case to a direct test.

## Functional requirements

| ID | Required behavior | Source | Task | Verification |
|---|---|---|---|---|
| F01 | Parse the approved five operation forms and finite identifiers. Preserve physical lines and zero-based token indices. Reject the complete parse if any line is malformed. | §§4, 6.2 | T03 | P01–P08 and line-ending cases |
| F02 | Push B on BEGIN. Permit nested scopes. Push S(x) only within an active scope under R2a. Apply R2b at Z₀. | §§3.2–3.3 | T04 | R1, R2a, R2b and G02, G04, G13 |
| F03 | COMMIT pops only a top B. Reject a top S(y) or Z₀. | §3.2 | T04 | R3–R5 and G03, G05, G06 |
| F04 | ROLLBACK(x) enters qRB(x), pops newer savepoints, and retains the nearest S(x). | §§3.2–3.6 | T04–T05 | R6, R8, R9 and G08, G10, G21 |
| F05 | RELEASE(x) enters qRL(x), pops newer savepoints, and removes the nearest S(x). | §§3.2–3.6 | T04–T05 | R7, R10, R11 and G07, G09, G14 |
| F06 | A search rejects at B or Z₀. Keep all prior pops. Rejection is terminal. | §§3.2–3.6 | T04–T05 | R12–R14 and G11, G12, G16–G20 |
| F07 | Accept after all symbols and forced ε moves finish in q₀. Distinguish CLOSED and OPEN_SCOPES. Accept empty input. | §§3.3–3.6 | T05 | G01, G02, G05, G15, G18 |
| F08 | Record each input move and each ε move. Include rule, before/after state and stack, consumed-input flag, and triggering physical line. Keep snapshots immutable. | §§6.2–6.5 | T05 | Golden traces and snapshot checks |
| F09 | Show accepted closed, accepted open, rejected, input error, and initial unvalidated status. Show the rejecting rule, line, reason, and remaining stack. Surface software failures as software errors. | §§6.6, 7.3, 12.1 | T06, T10 | Component and browser checks |
| F10 | All run views use one trace. Frame 0 is q₀ with [Z₀]. Frame k uses event k−1. Empty input has one frame. | §§6.2, 7.2 | T07–T10 | Navigation and synchronized-view tests |
| F11 | Support next transition, next statement, previous, reset, play/pause, and trace-row seek. Editing or loading an example stops playback and clears the result. | §7.2 | T06–T10 | Store, integration, and browser checks |
| F12 | Show stack bottom and top, concrete search identifiers, active diagram state/rule, all formal rules, and each ε move. Derive animation from snapshots. | §§7.3–7.4 | T08–T09 | G08 and G12 rendered frame by frame |
| F13 | Provide curated accepted, rejected, and nested-boundary examples. Match their descriptions to verified fixtures. | §§2.2, 13.2 | T06 | Example execution tests |

## Quality and delivery requirements

| ID | Required behavior | Source or approval | Task | Verification |
|---|---|---|---|---|
| Q01 | Keep the engine pure, synchronous, deterministic, and independent of browser and UI libraries. | §§5–6, D01 | T01, T03–T05 | Imports, repeated runs, engine tests |
| Q02 | Use strict TypeScript, readable names, discriminated unions, exhaustive variants, and boundary validation. | §12.1 and latest directive | All coding tasks | Type check and code review |
| Q03 | Use approved Effect boundaries and all required workhorse skills. Write per-file pseudocode comments before code and prune them after verification. | D04–D05 | All coding tasks | Dispatch and diff review |
| Q04 | Support keyboard use, visible focus, readable status text, reduced motion, adequate contrast, source-line navigation, and a narrow viewport. | §§7.4–7.5, 12.2 | T06–T11 | Automated and manual accessibility checks |
| Q05 | Treat editor text as data. Render it safely. Ship no client secrets. | §12.3 | T03, T06, T10 | Security review and markup input case |
| Q06 | Target 100% rule coverage and at least 95% engine branch coverage. Require all tests, TypeScript, lint, formatting, and build checks to pass. | §§8.4, 10.5, 13 | T01–T11 | Command logs and coverage map |
| Q07 | Keep 100-statement playback responsive. Measure full-snapshot costs. Obtain approval for application limits. Label a limit message separately from formal rejection. | §§6.7, 12.4, D08 | T07, T10–T11 | Performance sample and approved boundaries |
| Q08 | Reproduce install/build from one lockfile and pinned runtime. Run checks on PRs once the repository host is approved. Run the built app locally with external requests blocked. | §§8, 12.5, 13.3 | T01, T11 | Fresh install, CI, and offline E2E evidence |
| Q09 | Perform Neon then independent Astra review at engine and release milestones. Retain teammate approval and evidence. | D03, source §§11, 13 | M1, M2 | Audit reports and recheck records |
| Q10 | Keep durable documentation accurate and current brain state bounded. Preserve the audited file and record pending choices. | Latest directive | P0 and each checkpoint | Documentation checks and source hash |

## User workflows

1. A learner loads an example, validates it, and reads its outcome.
2. A presenter advances one transition to explain a push, pop, or retained savepoint.
3. An evaluator advances one statement and inspects all its ε moves.
4. A learner selects a rejection and focuses the responsible editor line.
5. A tester compares an identical input across repeated runs.
6. A groupmate follows the file index from the editor to the public engine API and a named rule test.

## Open parameters

`D06` (`ID = {a,b,c,d,e}`) and `D07` (source §4 exact grammar) are approved on 25 November 2026. `D08` approves a measure-first limit policy with a provisional 1,000-statement / 1,000-stack baseline; the final numeric cap awaits 100-statement measurement. The Python, SAVE, and streaming conflict remains open for academic conformance under D09.

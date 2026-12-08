# Requirements and traceability

Status is APPROVED under `D01`–`D13` on 25 November 2026 (retaining `D09` for academic conformance). Source references below refer to audited v1.0.1. Decision status is in [DECISIONS.md](DECISIONS.md). Implementation evidence starts pending until each task PR merges.

## Formal model

`M = (Q, Σ, Γ, δ, q₀, Z₀, F)` with predefined finite `ID = {a,b,c,d,e}` (`D06`).

- `Q = {q₀, qreject} ∪ {qRB(x), qRL(x) : x ∈ ID}` (12 states).
- `Σ = {BEGIN, COMMIT} ∪ {SAVE(x), RELEASE(x), ROLLBACK(x) : x ∈ ID}`.
- `Γ = {Z₀, B} ∪ {S(x) : x ∈ ID}`.
- `δ` is the partial transition function in source §3.2.
- The start state is `q₀`. The bottom symbol is `Z₀`. `F = {q₀}`.
- The stack is bottom-to-top. The rightmost symbol is the top.

The canonical transition table stays in the source. `R1`–`R14` contain 15 labeled cases because `R2` has cases `R2a` and `R2b`. The verification plan maps every case to a direct test.

## Functional requirements

| ID | Required behavior | Source | Task | Verification |
|---|---|---|---|---|
| F01 | Parse the approved five operation forms and finite identifiers (`ID = {a,b,c,d,e}`). Preserve physical lines and zero-based token indices. Reject the complete parse if any line is malformed. | §§4, 6.2 | T03 | P01–P08 and line-ending cases |
| F02 | Push `B` on `BEGIN`. Permit nested scopes. Push `S(x)` only within an active scope under `R2a`. Apply `R2b` at `Z₀`. | §§3.2–3.3 | T04 | R1, R2a, R2b and G02, G04, G13 |
| F03 | `COMMIT` pops only a top `B`. Reject a top `S(y)` or `Z₀`. | §3.2 | T04 | R3–R5 and G03, G05, G06 |
| F04 | `ROLLBACK(x)` enters `qRB(x)`, pops newer savepoints, and retains the nearest `S(x)`. | §§3.2–3.6 | T04–T05 | R6, R8, R9 and G08, G10, G21 |
| F05 | `RELEASE(x)` enters `qRL(x)`, pops newer savepoints, and removes the nearest `S(x)`. | §§3.2–3.6 | T04–T05 | R7, R10, R11 and G07, G09, G14 |
| F06 | A search rejects at `B` or `Z₀`. Keep all prior pops. Rejection is terminal. | §§3.2–3.6 | T04–T05 | R12–R14 and G11, G12, G16–G20 |
| F07 | Accept after all symbols and forced ε moves finish in `q₀`. Distinguish `CLOSED` and `OPEN_SCOPES`. Accept empty input. | §§3.3–3.6 | T05 | G01, G02, G05, G15, G18 |
| F08 | Record each input move and each ε move. Include rule, before/after state and stack, consumed-input flag, and triggering physical line. Keep snapshots immutable. | §§6.2–6.5 | T05 | Golden traces and snapshot checks |
| F09 | Show accepted closed, accepted open, rejected, input error, application limit, and initial unvalidated status. Show rejecting rule, line, reason, and remaining stack. Surface internal failures as software errors. | §§6.6, 7.3, 12.1 | T06, T10 | Component and browser checks |
| F10 | All run views use one trace. Frame `0` is `q₀` with `[Z₀]`. Frame `k` uses event `k−1`. Empty input has one frame. | §§6.2, 7.2 | T07–T10 | Navigation and synchronized-view tests |
| F11 | Support next transition, next statement, previous, reset, play/pause, and trace-row seek. Editing or loading an example stops playback and clears the result. | §7.2 | T06–T10 | Store, integration, and browser checks |
| F12 | Show stack bottom and top, concrete search identifiers, active inline `<svg>` diagram state/rule, all 15 formal rules, and each ε move. Derive GSAP animation from snapshots with reduced-motion bypass. | §§7.3–7.4 | T08–T09 | G08 and G12 rendered frame by frame |
| F13 | Provide curated accepted, rejected, and nested-boundary examples in typed `src/data/examples.ts`. Match descriptions to verified fixtures. | §§2.2, 13.2 | T06 | Example execution tests |

## Quality and delivery requirements

| ID | Required behavior | Source or approval | Task | Verification |
|---|---|---|---|---|
| Q01 | Keep the engine pure, synchronous, deterministic, and independent of browser and UI libraries. | §§5–6, D01 | T01, T03–T05 | Imports, repeated runs, engine tests |
| Q02 | Use strict TypeScript, readable names, discriminated unions, exhaustive variants, and boundary validation. | §12.1, D01, D04 | All coding tasks | Type check and PR review |
| Q03 | Apply `UB-mode`, `Ponytail` Ultra, and `TypeScript best practices` (warn-and-fallback to `AGENTS.md` if unavailable locally; no `effect-ts`). Write pseudocode comments before code and prune after verification. | D04, D05 | All coding tasks | Dispatch and PR diff review |
| Q04 | Support keyboard use, visible focus, readable status text, `prefers-reduced-motion` (`GSAP` bypass), adequate contrast, source-line navigation, and a narrow viewport. | §§7.4–7.5, 12.2 | T06–T11b | Automated and manual accessibility checks |
| Q05 | Treat editor text as data. Render it safely. Ship no client secrets. | §12.3 | T03, T06, T10 | Security review and markup input case |
| Q06 | Target 100% rule coverage and at least 95% engine branch coverage. Require tests, TypeScript, lint, formatting, and build checks to pass. | §§8.4, 10.5, 13 | T01–T11b | Command logs and coverage map |
| Q07 | Keep 100-statement playback smooth (`T10`). Enforce the fixed `1,000`-operation boundary cap before `validate()`, labeling excess inputs `APPLICATION LIMIT` (never `REJECTED`). | §§6.7, 12.4, D08 | T07, T10, T11b | 100-stmt run and `999`/`1,000`/`1,001` boundary tests |
| Q08 | Reproduce install, tests, build, and Playwright E2E inside the shared Playwright + Node `22` LTS Docker container (`D11`), with host `npm` (`Node >= 22`) as an offline classroom fallback and zero external network requests. | §§8, 12.5, 13.3 | T01, T11a, T11b | Docker build, host fallback, and offline E2E evidence |
| Q09 | Perform **Neon** review and teammate PR approval at `M1` and `M2` (`Astra` dual audits removed; Codex/OpenAI services optional under `D03`). | D03, §§11, 13 | M1, M2 | Audit reports and PR review records |
| Q10 | Keep the single documentation set accurate and `brain/TRACKER.md` bounded (`<= 200` lines, `<= 400` words). Preserve the audited source file. | Latest directive, D12 | P0 and each checkpoint | Documentation checks and source hash |

## Open parameters

`D06` (`ID = {a,b,c,d,e}`), `D07` (source §4 grammar), and `D08` (fixed `1,000`-operation boundary cap) are approved on 25 November 2026. Only `D09` (reconciling the 17-page proposal PDF differences regarding `SAVE(a)` on `Z₀`, Python, and streaming) remains open for instructor confirmation before final academic grading.

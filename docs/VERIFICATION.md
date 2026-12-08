# Verification and audit plan

Status is READY FOR RELEASE REVIEW: `T01`–`T11b` and PRs #19–#27 are merged on `origin/dev` (`93899d9`), `M1` engine audit and `M2` **Neon** technical audit passed, and final release awaits `dev` -> `main` teammate PR approval (teammate dry-run completed by Joe on 8 December 2026; `D09` remains open). Requirements are in [REQUIREMENTS.md](REQUIREMENTS.md). Task ownership and per-task gates are in [PLAN.md](PLAN.md) and [FOR-DEVS.md](../FOR-DEVS.md).

## Primary test boundaries

Run correctness checks through `tokenize` and `validate`. Add direct `stepTransition` tests for the full partial transition function, including `R14`. Component tests run against real engine traces or `T02` fixtures (without mocking out formal DPDA semantics). Browser E2E tests run against the built static `dist/` app inside the shared Docker Playwright container.

Write a failing behavior check before non-trivial logic under `UB-mode`, confirm why it fails, implement the smallest complete fix under `Ponytail` Ultra, and re-run checks.

## Direct transition coverage

| Cases | Minimum direct evidence |
|---|---|
| R1 | Push `B` from every legal top in `q₀`. |
| R2a | Push `S(x)` above `B` and above `S(y)`. |
| R2b | Reject `SAVE(x)` on `Z₀` without changing the stack. |
| R3 | Pop `B` on `COMMIT`. |
| R4, R5 | Reject `COMMIT` on `S(y)` and on `Z₀`. |
| R6, R7 | Consume named operation and enter target-specific `qRB(x)` or `qRL(x)` without a pop. |
| R8, R9 | Retain matching rollback target or pop a newer, different savepoint. |
| R10, R11 | Remove release target or pop a newer, different savepoint. |
| R12, R13 | Reject at `B` and `Z₀`. Preserve stack at that move. |
| R14 | For every symbol in `Σ` and every top in `Γ`, stay in `qreject`, consume the symbol, and preserve the stack. No ε move enabled. |

Enumerate finite state/top/input combinations for `ID = {a,b,c,d,e}`. Verify at most one applicable rule per combination, mutual exclusion of ε and input moves, no ε move in `q₀` or `qreject`, and distinct disabled moves for undefined transitions.

## Golden corpus and parser corpus

Use exact `G01`–`G21` and `P01`–`P08` inputs and expectations from source §10.2 (`T02`, Bea). Keep `P08` split into two inputs (`begin` and `SAVE(A)`). Do not change expectations to fit code.

Verify full traces for `G08`, `G09`, `G11`, and `G12` (state, stack, rule, `processedInputCount`, initiating physical `line`, and contiguous 1-based `step`). Verify `G11` and `G12` keep partial pops, `G14` and `G21` resolve nearest duplicate savepoint names, and `G01` renders only Frame `0`.

Add parser checks for LF/CRLF, EOF without trailing newline, blank lines, surrounding spaces/tabs, exact uppercase syntax, malformed line after a valid prefix, and literal markup rendered safely as text.

## Invariants and acceptance

- `Z₀` remains at index `0` and occurs once in every reachable snapshot.
- Stack symbols and search targets belong to `ID = {a,b,c,d,e}`.
- Searches pop only `S(y)` and never cross `B`.
- Forced ε moves exhaust before the next operation.
- Identical input produces identical traces and verdicts.
- Earlier snapshots stay immutable across future transitions and new runs.
- Every accepted run consumes all operations and ends in `q₀`. Open scopes remain `ACCEPTED`.
- Rejection is terminal; validation stops at the first rejecting event.

## UI and lifecycle checks

1. Validate empty input and inspect Frame `0`.
2. Load `G08` and step through `R6`, `R9`, `R8`, and `RELEASE` separately.
3. Seek a row and confirm editor line, inline `<svg>` active state/rule/target (`qRB(x)`/`qRL(x)`), stack view, and trace row match the same `SimulationFrame`.
4. Test `nextStatement` from Frame `0`, inside an ε search, at statement end, and at the final frame.
5. Use `Previous` and `Reset` after a destructive rejecting search.
6. Edit or load a sample during playback: timer stops and stale results clear immediately.
7. Start a new run during playback: no old timer advances the new run.
8. Trigger rapid frame seeks and component unmount on `StackView.tsx`: verify `gsap.context()` cleans up tweens with no orphaned animations, and verify `prefers-reduced-motion` bypasses `GSAP` animations while keeping text feedback.
9. Verify `SequenceEditor.tsx` renders local `Monaco` workers offline plus an accessible text summary outside Monaco.
10. Navigate a 100-statement trace smoothly (`T10`). Test `999`, `1,000`, and `1,001` operations (`T07`, `T11b`) and verify `1,001` reports `APPLICATION LIMIT` cleanly (never `REJECTED`).
11. Trigger an internal software failure (`SOFTWARE ERROR`) and verify it never renders as a formal DPDA verdict.

## Release checks

| Check | Required evidence |
|---|---|
| Unit | Tokenizer, stack, direct `R1`–`R14` matrix, and store boundary checks pass. |
| Engine integration | All `G01`–`G21` sequences and critical traces pass. |
| UI integration | Editor, Monaco offline summary, GSAP stack cleanup, inline `<svg>` diagram, and synchronized `App.tsx` flows pass. |
| E2E (Docker Playwright) | Valid (`G08`, `G15`), rejected (`G06`, `G12`), playback/cap (`999`/`1,000`/`1,001`), offline request blocking, reduced motion, and narrow viewport pass against production `dist/`. |
| Types and lint | Strict TypeScript, ESLint, and Prettier checks pass. |
| Build | Fresh container install (`docker compose build`) and host `npm ci && npm run build` (`Node >= 22`) pass. |
| Collaboration | Teammate PR approvals (checking `R1`–`R14` for engine PRs) recorded in GitHub PR history on `dev` before `main` PR. |
| Coverage | `100%` formal rule coverage and `>= 99%` engine branch coverage (enforced by `vite.config.ts` thresholds). |
| Accessibility | Keyboard-only primary actions, visible focus, screen-reader summaries outside Monaco, contrast, and `prefers-reduced-motion` pass automated and manual checks. |
| Offline | Serve `dist/` locally with external requests blocked; verify local Monaco workers, SVG diagram, rules, styles, and playback. |
| Limits | `999`, `1,000`, and `1,001` operation inputs verified (`APPLICATION LIMIT` distinct from `REJECTED`). |
| Documentation | Teammate verifies `README.md`, `USER_GUIDE.md`, and `PRESENTATION_NOTES.md` and explains `G08`, `G06`, `G12`, `G15`. |
| Delegation docs | `FOR-DEVS.md` matches `docs/PLAN.md` balanced ownership (`Dev A`–`Dev D`), per-task gates, run-once `.txguard-setup-done` workflow, and zero broken Markdown links. |

npm scripts follow source §8.4 plus later additions: `dev`, `build`, `preview`, `typecheck`, `lint`, `format:check`, `test`, `test:coverage`, `test:e2e`, `test:e2e:ledger`, `check:dist` (fails on Live Ledger code or CDN URLs in `dist/`), and `server`. Record container and host command results with exact revision hashes.

## Milestone audits (Neon + teammate review)

`M1` follows engine completion (`T02`–`T05`). `M2` follows release readiness (`T10`, `T11a`, `T11b`). Under `D03` (revised 25 November 2026), mandatory dual-model `Astra` audits are retired and Codex/OpenAI services are optional. At both milestones:

1. **Neon audit:** Compare code, tests, rules `R1`–`R14`, `G01`–`G21`, `P01`–`P08`, lifecycle cleanup (`playback` timer, `GSAP` `gsap.context()`), offline `Monaco` workers, and workflow simplicity against requirements and [DECISIONS.md](DECISIONS.md).
2. **Teammate review:** At least one teammate who did not author the module verifies the primary code and test logs and approves the PR (`dev` for `M1`, `main` for `M2`).
3. **Pass criteria:** Zero unresolved Critical or Major defects affecting formal verdicts, trace immutability, offline build, or accessibility; flag unnecessary wrappers or dead code for removal.

## Evidence index

| Checkpoint | Evidence | Status |
|---|---|---|
| Planning & balanced revision | Balanced `D01`–`D13`, deleted 21 uppercase guides (`D12`), updated `GLOSSARY.md` and `FOR-DEVS.md`, verified links, bounded `TRACKER.md`, and source SHA-256 on 25 November 2026 | Passed. Phase `P1` (`T01`) authorized; `D09` instructor conformance check remains open. |
| Folder scaffold (`D12`) | 21 uppercase guides created 23 November 2026; retired and deleted 25 November 2026 per `Q5` | Retired. Single documentation set active. |
| Delegation & setup (`D13`) | Balanced 4-dev split (`Bea` on Hydrogen-only `T02`, `T08`, `T09`), per-task gates, and run-once Docker setup on 25 November 2026 | Passed. Ready for `T01` on task branch. |
| M1 engine | `origin/dev` `d2562a1`, 100% formal rules (`R1`–`R14` across 1,512 combinations), 99.13% engine branch coverage, `G01`–`G21`, `P01`–`P08`, zero UI/DOM/timer imports verified by **Neon** | Passed. `T01`–`T05` merged to `dev`. |
| M2 release | `origin/dev` `93899d9` (8 December 2026): `26/26` Vitest (`228/228` tests, `99.13%` engine branch coverage, `100%` `R1`–`R14`), `15/15` offline Playwright E2E against `dist/`, `2/2` Live Ledger Playwright E2E, `0` Live Ledger chunks or CDN URLs in `dist/`, offline Monaco worker RPC, strict TypeScript/ESLint/Prettier CI (`47998783872`), and valid Markdown links | Technical audit passed (**Neon**). Audit fixes merged (PR #27). Teammate dry-run completed by **Joe** (`Dev A`, 8 December 2026). `D15` approved; `D09` remains open. Pending teammate GitHub approval on `dev` -> `main` PR. |

## P0 exit and balanced decision revision record - 25 November 2026

On 25 November 2026, the team exited `P0` and approved the balanced `D01`–`D13` baseline:

- Kept audited v1.0.1 TypeScript rules (`ID = {a,b,c,d,e}`, source §4 syntax, `R2b` rejects `SAVE(x)` on `Z₀`), retaining the `D09` academic-conformance reminder for instructor confirmation before final grading.
- Kept `Monaco` (local offline workers + accessible outside-Monaco summary) and `Playwright` (inside one shared Playwright + Node `22` LTS Docker container with host `npm >= 22` fallback).
- Replaced `React Flow` with an inline `<svg>` DPDA diagram, replaced `Motion` with `GSAP` (`gsap.context()` cleanup + reduced-motion bypass), replaced `shadcn/ui` with plain accessible Tailwind HTML controls, and dropped `effect` / `examples.json` in favor of typed `src/data/examples.ts`.
- Deleted all 21 `<FOLDER_NAME_UPPERCASE>.md` guides (`D12`), removed `Astra` dual audits and made Codex/OpenAI optional (`D03`), moved missing local skill plugins to warn-and-fallback (`D04`), and locked the fixed `1,000`-operation boundary cap (`D08`) plus `GLOSSARY.md` terms (`Application limit`, `Software error`).
- Adopted balanced 3-task-per-dev ownership (`Dev A` Joe, `Dev B` Ali, `Dev C` Renz, `Dev D` Bea on Hydrogen-only tasks `T02`, `T08`, `T09`), per-task dependency gates, and run-once Docker + Git setup via `.txguard-setup-done`.
- Preserved audited source SHA-256 `debfc3ad5f0813875ad1e387d203842599ec3ee1f559d37d743ab73395a129d1` and verified local Docker `29.9.2` / Compose `v5.6.1`.

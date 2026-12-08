# Decision register

Updated on 8 December 2026 (`D14` merged, `D15` approved). APPROVED means the user explicitly chose the option. PENDING means the user has not approved it. Planning, balanced decisions `D01`–`D15` (retiring `D05` Effect adoption and `D12` uppercase folder guides), and Phase `P1` (`T01` scaffold, Docker setup, package installation, and shared contracts on a task branch via PR to `dev`) are approved. Per-task dependency gates govern `T02`–`T11b`, with `M1` before `T10` integration and `M2` before `dev` to `main` release.

## D01 - Application architecture

- Question. Which application architecture governs the Studio?
- Options. React + Vite + strict TypeScript, or Next.js static export.
- Advantages and disadvantages. Vite matches audited §8 and gives a small static build. Next.js adds framework concepts that this single-workspace app does not require.
- Consequences and dependencies. The planned application build uses Vite. Earlier Next.js planning is superseded. All UI and tooling tasks depend on this choice.
- Recommendation. React + Vite + strict TypeScript.
- Status. APPROVED.
- Approval reference. The user requested “Replace Next.js with React + Vite + strict TypeScript” in the PDF revision directive on 19 November 2026.

## D02 - UI and verification libraries

- Question. Which UI and test libraries should the plan use?
- Options. The full audited library list, or a balanced selection replacing heavy graph/UI-wrapper packages while retaining Monaco, GSAP, and Playwright.
- Advantages and disadvantages. Keeping `Monaco` preserves VS Code line diagnostics and markers with local worker bundling and an accessible text summary. Replacing `React Flow` with an inline `<svg>` DPDA diagram eliminates layout drag for 12 fixed states while preserving exact textbook shapes. Using `GSAP` for stack push/pop animations (with `gsap.context()` cleanup and `prefers-reduced-motion` bypass) keeps declarative React state clean without `Motion`. Dropping `shadcn/ui` for plain accessible HTML controls with `Tailwind` removes wrapper boilerplate. Keeping `Playwright` inside Docker gives cross-platform E2E evidence without per-laptop browser setup drift.
- Consequences and dependencies. Use `Monaco`, inline `<svg>`, `Zustand`, `Tailwind` with plain accessible HTML controls, `GSAP`, `Vitest`, `React Testing Library`, and `Playwright`.
- Recommendation. Adopt this balanced UI and test stack.
- Status. APPROVED (revised 25 November 2026).
- Approval reference. Earlier UI/test baseline amended on 25 November 2026 across Rounds 2–3: keep `Monaco` (`Q2a`), drop `React Flow` for inline `<svg>` (`Q2b`), use `GSAP` instead of `Motion` (`Q2c`), resume with `Playwright` in Docker (`Q3`, `Q9`), and drop `shadcn/ui` for plain accessible Tailwind HTML controls (`Q12`).

## D03 - Review and tracking policy

- Question. How much orchestration is required?
- Options. Dual-model (`Neon` + `Astra`) audits and mandatory Codex gates, or `Neon` + `Hydrogen` routing with teammate PR review and optional Codex/OpenAI services.
- Advantages and disadvantages. Dropping mandatory `Astra` dual-model audits removes cross-vendor coordination drag and lets Codex and OpenAI-related services remain optional. Keeping **Neon** (Lead, core engine, M1/M2 milestone audit) and **Hydrogen** (`Dev D` fixtures and visual UI) plus mandatory teammate PR review preserves correctness without idle waiting.
- Consequences and dependencies. Retain `Neon` milestone audits at `M1` and `M2`, mandatory teammate PR review against `R1`–`R14` for engine changes, `docs/PLAN.md` task headings as the local tracker, and `brain/PHASE.md` + bounded `brain/TRACKER.md` (`<= 200` lines and `<= 400` words). Remove mandatory `Astra` audits.
- Recommendation. `Neon` and `Hydrogen` routing, one durable plan, two bounded brain files, and teammate PR reviews.
- Status. APPROVED (revised 25 November 2026).
- Approval reference. On 25 November 2026 (`Q6`, `Q11`), the user dropped the dual-model (`Astra`) audit requirement, kept `Neon` and `Hydrogen` collaboration plus teammate PR review, and made Codex and OpenAI-related services optional.

## D04 - Workhorse coding discipline

- Question. Which practices must each coding workhorse apply?
- Options. Require four fixed local skill paths (including `effect-ts`) on every machine, or keep `UB-mode`, `Ponytail` Ultra, and `TypeScript best practices` with warn-and-fallback to `AGENTS.md` core rules.
- Advantages and disadvantages. Requiring personal-path skill plugins blocks teammates on other machines. Dropping `effect-ts` (following `D05`) and letting missing local skill plugins warn once and fall back to the core coding rules in `AGENTS.md` preserves code quality without blocking developers.
- Consequences and dependencies. Activate `UB-mode`, `Ponytail` Ultra, and `TypeScript best practices` when available; otherwise warn once and apply the core rules in `AGENTS.md` (pure DPDA engine, Type System Discipline, smallest complete change, pseudocode-first comments pruned after verification, and Vitest behavior tests).
- Recommendation. Keep the three core coding skills with warn-and-fallback and project verification gates.
- Status. APPROVED (revised 25 November 2026).
- Approval reference. Amended on 25 November 2026 (`Q4`, `Q6`, `Q11`): dropped `effect-ts` and made missing local skill plugins warn-and-fallback to `AGENTS.md` core rules.

## D05 - Effect adoption

- Question. Should `effect` and `Effect.Schema` be used to decode bundled example data?
- Options. Keep `effect` + `examples.json` + `Effect.Schema`, or drop `effect` and export a typed `readonly` array in `src/data/examples.ts`.
- Advantages and disadvantages. Bundled examples are static compile-time data owned by the team, so `effect` adds dependency and learning cost for zero automata or boundary gain. Plain TypeScript `readonly` constants achieve full type safety directly.
- Consequences and dependencies. Do not install `effect` and do not create `examples.json`. Remove `effect-ts` from required skills. Keep `src/data/examples.ts` as a plain typed `readonly` catalogue.
- Recommendation. Drop `effect` and `examples.json`; use typed TypeScript constants.
- Status. SUPERSEDED / DROPPED (25 November 2026).
- Approval reference. On 25 November 2026 (`Q4`), the user approved dropping the `effect` framework and `examples.json` in favor of typed constants in `src/data/examples.ts`.

## D06 - Finite identifiers

- Question. Which finite ID set should the demo accept?
- Options. The audited a–e set, or another explicitly enumerated finite set.
- Advantages and disadvantages. a–e matches the examples and yields 12 formal states. Another set can fit course needs but changes fixtures, displayed alphabets, and state count.
- Consequences and dependencies. Locks `config.ts`, named-operation parsing, diagram enumeration, and alphabet coverage expectations to `ID = {a,b,c,d,e}`.
- Recommendation. ID = {a,b,c,d,e}.
- Status. APPROVED.
- Approval reference. On 25 November 2026, the user approved `ID = {a,b,c,d,e}` and kept it locked in Round 1.

## D07 - Editor grammar

- Question. Is source §4 the exact editor grammar?
- Options. Case-sensitive commands, one per physical line, or a more permissive grammar with explicitly listed additions.
- Advantages and disadvantages. The strict grammar is small and matches P01–P08. Additional syntax needs approved expectations and help text.
- Consequences and dependencies. Tokenizer acceptance, parser fixtures, and editor help follow source §4: surrounding spaces/tabs, blank lines, LF/CRLF, and EOF without a trailing newline are accepted; semicolons and lowercase commands produce `INPUT ERROR`.
- Recommendation. Adopt source §4 as written.
- Status. APPROVED.
- Approval reference. On 25 November 2026, the user approved adopting audited source §4 as written.

## D08 - Application limits

- Question. What limits protect the traced browser demo without conflicting with the audited specification?
- Options. Defer the cap until a 100-statement benchmark, or lock one fixed `1,000`-operation boundary cap now and verify 100-statement navigation in `T10`.
- Advantages and disadvantages. Every rule in `R1`–`R14` pushes at most one symbol, so capping input at `1,000` operations at the input/store boundary guarantees `<= 1,000` pushed frames (`<= 1,001` stack symbols including `Z₀`). This satisfies audited source §§6.7 and 12.4 while keeping `validate()` 100% pure with zero limit logic inside the DPDA.
- Consequences and dependencies. Check the `1,000`-operation limit once in `simulationStore.ts` (`T07`) before calling `validate()`. Label exceeded inputs as `APPLICATION LIMIT`, never `REJECTED`. Verify smooth 100-statement navigation in `T10` and test `999`, `1,000`, and `1,001` operations in `T11b`.
- Recommendation. Lock the fixed `1,000`-operation boundary cap now.
- Status. APPROVED (revised 25 November 2026).
- Approval reference. On 25 November 2026 (`Q7`), the user approved locking the `1,000`-operation boundary cap without conflicting with audited source §§6.7 and 12.4, keeping `validate()` pure, and adding `Application limit` and `Software error` to `docs/GLOSSARY.md`.

## D09 - Governing academic proposal

- Question. Which proposal version governs academic conformance?
- Options. Ratify audited Studio behavior, or approve an amendment after comparison with the course proposal.
- Advantages and disadvantages. The audited behavior has explicit tests. The available 17-page PDF contains conflicting objectives and rules. Its approval status is unverified.
- Consequences and dependencies. Studio implements R2b/G04, one TypeScript engine, and full-sequence validation. The 17-page PDF allows SAVE(a) on Z₀ and names Python and whole-log/streaming deliverables. Faculty conformance claims require reconciliation before final grading. Preserve the audited file.
- Recommendation. Obtain the exact governing course version and record the instructor/team resolution before M1/final grading.
- Status. APPROVED for Studio implementation direction; PENDING for academic conformance (explicit blocker retained).
- Approval reference. The user chose “Website in TypeScript” and later reaffirmed alignment with audited v1.0.1. On 25 November 2026 (`Q1`), the user reaffirmed building to audited v1.0.1 while verifying the 17-page proposal PDF conflict with the instructor before final grading.
- Comparison reference. The local comparison used /Users/macbook/Downloads/[Automata] Proposal Paper 1.pdf, pp. 5, 10, 13–15. The baseline cites a different seven-page file. The local path is provenance, not a repository dependency.

## D10 - Source layout and task contracts

- Question. Should the proposed file contracts and task breakdown be used for implementation?
- Options. Keep the earlier split, or update `docs/MODULES.md` and `docs/PLAN.md` for Docker, `src/stores/types.ts` (`SimulationFrame` + callbacks), `src/test/setup.ts`, `src/data/examples.ts`, plain Tailwind HTML controls, and balanced 3-task-per-dev ownership.
- Advantages and disadvantages. Moving Docker setup, shared `SimulationFrame` types, and `src/test/setup.ts` into `T01` eliminates artificial waiting and lets all four teammates start on merged contracts with zero file overlap. Removing `examples.json` and `src/components/ui/` reduces clutter.
- Consequences and dependencies. Gates `T01`–`T11b` file ownership in `docs/MODULES.md` and `docs/PLAN.md`.
- Recommendation. Approve the revised layout and balanced task breakdown.
- Status. APPROVED (revised 25 November 2026).
- Approval reference. On 25 November 2026 (`Q12`, `Q14`, `Q15`), the user confirmed the `T01` additions, removal of `examples.json` and `src/components/ui/`, and balanced 3-task-per-developer split.

## D11 - Setup, ownership, and delivery

- Question. Which package manager, runtime environment, human owners, and delivery target should be used?
- Options. Host-only Node, or one Docker Playwright + Node `22` LTS container with host `npm` fallback, plus confirmed team owners.
- Advantages and disadvantages. One Docker container (`mcr.microsoft.com/playwright` with Node `22` LTS and isolated container `node_modules`) aligns Node, `npm`, `Vitest`, and `Playwright` across every teammate's laptop without macOS/Windows native binary clashes. Retaining host `npm` (`Node >= 22`, `.nvmrc` = `22`) preserves an offline classroom fallback if a demo machine lacks Docker.
- Consequences and dependencies. `T01` creates `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.nvmrc` (`22`), `package.json` (`engines.node >= 22`), `package-lock.json`, and `.gitignore` (ignoring `.txguard-setup-done`). Local static demo (`npm run build` + `npm run preview`) and GitHub `dev`/`main` PR workflow remain active. Confirmed owners: `Dev A` = Joe The Mark (Joemarc Jr. D. Castillo, Neon), `Dev B` = Ali The Andrei (Ali L. Tanting, Neon), `Dev C` = Renz The Law (Lawrenz Matthew Garcia, Neon), `Dev D` = Bea The Goat (Beatrice R. Carag, Hydrogen only).
- Recommendation. Use Docker Playwright + Node `22` LTS as the primary team environment with host `npm` fallback and confirmed named owners.
- Status. APPROVED (revised 25 November 2026).
- Approval reference. On 25 November 2026 (`Q3`, `Q8`, `Q9`, `Q12`, `Q13`), the user approved Docker containerization (Playwright + Node `22` LTS in `T01`), host `npm` fallback, and the four named `Dev A`–`Dev D` assignments.

## D12 - Folder scaffold and per-folder documentation rule

- Question. Should the 21 `<FOLDER_NAME_UPPERCASE>.md` human folder guides and AI-ignore rule remain?
- Options. Keep the 21 uppercase folder guides, or delete them and keep one documentation set.
- Advantages and disadvantages. Maintaining 21 uppercase folder guides duplicates `docs/README.md`, `docs/MODULES.md`, and `FOR-DEVS.md`, creates drift as code evolves, and adds zero project value. Removing them leaves empty scaffold directories out of Git until each task adds real files.
- Consequences and dependencies. Deletes all 21 `<FOLDER_NAME_UPPERCASE>.md` files (`TXGUARD.md`, `brain/BRAIN.md`, `docs/DOCS.md`, `src/SRC.md`, and peers) and removes the AI-ignore rule from `AGENTS.md` and `docs/`. Keeps `docs/README.md`, `docs/`, `FOR-DEVS.md`, and planned root `README.md` as the single documentation set.
- Recommendation. Delete the 21 uppercase folder guides and maintain one documentation set.
- Status. RETIRED / DELETED (25 November 2026).
- Approval reference. On 25 November 2026 (`Q5`), the user approved deleting all 21 uppercase folder guides and keeping one documentation set.

## D13 - Developer delegation, per-task gates, and run-once setup

- Question. How should tasks be divided across 4 developers when Dev D (Bea) uses Hydrogen only, how should waiting be minimized, and how should `setup for dev A/B/C/D` work?
- Options. Rigid global phase freezes with read-only setup, or a Hydrogen-safe 3-task-per-dev split, per-task dependency gates, and a run-once Docker + Git setup command.
- Trade-off. Assigning Bea `T02` (`fixtures`), `T08` (`StackView` + `TransitionTrace`), and `T09` (`StateDiagram` + `FormalRules`) keeps all three of her tasks suited to Hydrogen with zero idle waiting after `T01`. Reassigning `T05` and `T11b` to Joe (`Dev A`) and `T07` to Renz (`Dev C`) keeps load equal (3 tasks each, zero file overlap). Per-task gates replace the global freeze while keeping `M1` before `T10` integration and `M2` before `dev` to `main`. Making `setup for dev A/B/C/D` run Docker + Git bootstrap once per machine (tracked via ignored `.txguard-setup-done` storing role and `Dockerfile` + `package-lock.json` hashes) aligns environments automatically before printing the ASD-STE100 briefing.
- Dependencies. `T01` merges first; downstream tasks start as soon as their direct contract merges.
- Recommendation. Adopt the Hydrogen-safe 3-task-per-dev split, per-task dependency gates, and run-once Docker + Git setup.
- Status. APPROVED (revised 25 November 2026).
- Approval reference. On 25 November 2026 (`Q10`, `Q10a`, `Q14`, `Q15`), the user approved the run-once setup with `.txguard-setup-done`, the Hydrogen-only rebalance for Dev D (Bea), and per-task dependency gates.

## D14 - Optional Supabase PostgreSQL live transaction guard demo

- Question. How should TxGuard Studio demonstrate real-world PostgreSQL transaction guarding on Supabase without breaking the `v1.0.1` offline static release or formal engine purity?
- Options. Modify the core `v1.0.1` workspace to depend on Supabase directly, or build an opt-in Node `22` (`node:http` + `pg`) pre-execution transaction guard and Live Ledger panel (built on `feature/supabase-demo`, now merged) gated by `VITE_ENABLE_LIVE_LEDGER=true`.
- Advantages and disadvantages. Keeping the live database demo opt-in on `feature/supabase-demo` preserves the `v1.0.1` offline zero-network release on `dev` and `main`, keeps `src/engine/` 100% pure TypeScript shared by client and server, prevents SQL injection via allowlisted parameterized `TRANSFER(from, to, amount)` actions, and avoids Express/Fastify framework bloat under Ponytail Ultra. It requires a server-side `.env` with a Supabase Session Pooler URI (port `5432`) and synthetic PostgreSQL savepoints for nested `BEGIN`/`COMMIT`.
- Consequences and dependencies. Adds `.env.example`, `docs/SUPABASE_PLAN.md`, `docs/SUPABASE_GUIDE.md`, `supabase/schema.sql`, `server/*`, opt-in frontend ledger modules (`src/data/ledgerExamples.ts`, `src/services/ledgerApi.ts`, `src/stores/ledgerStore.ts`, `src/components/ledger/LiveLedgerPanel.tsx`), and mocked E2E coverage (`e2e/live-ledger.spec.ts`) across six gated phases (`S01`–`S06`). Default builds with `VITE_ENABLE_LIVE_LEDGER` unset continue to make `0` external network requests.
- Recommendation. Build the opt-in Node `22` `node:http` + `pg` live transaction guard on `feature/supabase-demo` gated by `VITE_ENABLE_LIVE_LEDGER=true`.
- Status. APPROVED and MERGED into `dev` (7 December 2026, PR #19 — opt-in via `VITE_ENABLE_LIVE_LEDGER=true`).
- Approval reference. On 7 December 2026, the user explicitly approved all four `D14` choices: separate branch `feature/supabase-demo` from `origin/dev`, opt-in `VITE_ENABLE_LIVE_LEDGER=true` panel, Node `22` built-in `node:http` + `pg` backend, and dedicated plan/guide documentation (`docs/SUPABASE_PLAN.md` and `docs/SUPABASE_GUIDE.md`).

## D15 - Accepted residual security risks for the classroom release

- Question. Which known dependency and TLS risks does the team accept for the offline classroom release?
- Options. Accept both risks and document them, or downgrade `monaco-editor` to `0.53.0` (major version change) and require strict TLS CA setup for every demo.
- Advantages and disadvantages. `npm audit` reports `dompurify` (high) through `monaco-editor`. The only offered fix is a major downgrade. The app never passes untrusted HTML to Monaco. The Live Ledger relaxes PostgreSQL TLS verification (`rejectUnauthorized: false`, `server/dbExecutor.ts`) so the Supabase Session Pooler works without a custom CA. The server warns at startup. Strict TLS (`sslmode=verify-full` with `NODE_EXTRA_CA_CERTS`) is documented for untrusted networks. Dev-only `cross-spawn` and `minimatch` advisories were fixed with `npm audit fix`.
- Consequences and dependencies. Re-check `npm audit` before each release. Upgrade `monaco-editor` when a release ships a patched `dompurify`.
- Recommendation. Accept both risks for the classroom release.
- Status. APPROVED (8 December 2026).
- Approval reference. On 8 December 2026, the user explicitly approved `D15` in the request "approve D15, post a PR then u audit and merge it".

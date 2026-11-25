# Developer assignments and workflow

Open the project on `dev`. In the agent chat, run `setup for dev A` (or `B`, `C`, or `D`; either letter case works). Run it again after major handoffs or when `Dockerfile` or `package-lock.json` changes.

## Team roster

| Role | Member | Branch handle | Model | Owned tasks |
|---|---|---|---|---|
| **Dev A** | **Joe The Mark** (Joemarc Jr. D. Castillo) | `jm` | Neon | `T01` → `T05` → `T11b` |
| **Dev B** | **Ali The Andrei** (Ali L. Tanting) | `ali` | Neon | `T03` → `T06` → `T10` |
| **Dev C** | **Renz The Law** (Lawrenz Matthew Garcia) | `renz` | Neon | `T04` → `T07` → `T11a` |
| **Dev D** | **Bea The Goat** (Beatrice R. Carag) | `bea` | **Hydrogen only** | `T02` → `T08` → `T09` |

`Dev D` owns **Hydrogen-only** tasks (`T02`, `T08`, `T09`). Codex and OpenAI-related services are optional under `D03`.

## Developer setup and briefing

Setup is no longer read-only. When a teammate sends `setup for dev A/B/C/D`:

1. **Check the run-once marker (`.txguard-setup-done`):** Look for `.txguard-setup-done` at the repo root (listed in `.gitignore`). Record or read `role`, `status=ok`, `dockerfile_sha256`, and `lockfile_sha256` (`absent` before `T01` merges).
   - If the marker exists with `status=ok`, matches the requested role, and matches current `Dockerfile` and `package-lock.json` hashes, **skip bootstrap** and jump to step 5.
   - Otherwise (marker missing, previous error, role change, or updated `Dockerfile`/`package-lock.json`), run steps 2–4.
2. **Git sync check (safe):** Run `git status -sb` and `git fetch origin dev`. Never delete or reset uncommitted files or switch branches silently. Warn if the local branch is behind `origin/dev` or has dirty files, and instruct how to pull `origin/dev`.
3. **Docker bootstrap (when `Dockerfile` exists after `T01`):**
   - Check `docker info`. If Docker is not running, stop without writing `status=ok` and tell the developer to start Docker Desktop/Engine (or use host `Node >= 22` as fallback).
   - Run `docker compose build`.
   - Verify the container toolchain: `docker compose run --rm app node -v` and `docker compose run --rm app npm -v`. Run `docker compose run --rm app npm test -- --run` once tests exist.
   - Before `T01` merges (no `Dockerfile` yet), verify `docker --version` and `git status` only, and record `dockerfile_sha256=absent` and `lockfile_sha256=absent`.
4. **Write `.txguard-setup-done`:** Write `role`, `status=ok`, `dockerfile_sha256`, `lockfile_sha256`, and timestamp only after steps 2–3 succeed. Never write `status=ok` on error.
5. **Print the ASD-STE100 role briefing (under 250 words):**
   1. Name active phase/checkpoint (`brain/PHASE.md`, `brain/TRACKER.md`) and active lead (**Neon**).
   2. List the developer's 3 tasks in order, highlighting the next task, deliverables, owned files, and required inputs.
   3. State what the developer can do today based on merged PRs in `dev`, separating start conditions from final acceptance dependencies.
   4. State verification commands (Docker primary + host `npm` fallback), skill status (`UB-mode`, `Ponytail` Ultra, `TypeScript best practices` — warn-and-fallback to `AGENTS.md`), and one-branch-per-task PR instructions (`<dev>-v1-<TaskID>`, never commit directly to `dev` or `main`, never reuse a branch across two tasks).
   5. End with the 1-sentence handoff message to send after merging the next PR.

## Per-task dependency gates

`T01` is the single foundation gate. Once `T01` merges into `dev`, developers do **not** wait for unrelated tasks to finish before starting downstream work:

- **After `T01` merges (`dev`):**
  - `Dev D` (Bea) starts `T02`, then immediately starts `T08` and `T09` (Hydrogen) against `T01` contracts (`src/engine/types.ts`, `src/stores/types.ts`, `src/test/setup.ts`) and `T02` fixtures.
  - `Dev B` (Ali) starts `T03` (waits for `T02` only for final fixture run), then starts `T06` once `T03` merges (waits for `T05` for full engine test).
  - `Dev C` (Renz) starts `T04`, then starts `T07` against `T01` contracts (waits for `T05` for real-engine run).
  - `Dev A` (Joe) starts `T05` trace/validator structure right away (waits for `T03` + `T04` to wire `validate()`, and `T02` to run `G01`–`G21`).
- **M1 engine gate:** `T02`, `T03`, `T04`, and `T05` must pass `G01`–`G21`, `P01`–`P08`, `R1`–`R14`, Neon M1 audit, and teammate review on `dev` before `T10` merges.
- **T10 integration gate:** `T06`–`T09` must merge into `dev` before `T10` finishes integrating `App.tsx`.
- **M2 release gate:** `T10`, `T11a`, `T11b`, Neon M2 audit, and teammate approval must pass on `dev` before opening/merging the release PR to `main`.

```mermaid
flowchart LR
  T01["T01 · Joe (A) · Scaffold, Docker, Types"] --> T02["T02 · Bea (D) · Fixtures"]
  T01 --> T03["T03 · Ali (B) · Tokenizer"]
  T01 --> T04["T04 · Renz (C) · Stack & Rules"]
  T01 --> T05["T05 · Joe (A) · Validator & Trace"]
  T01 --> T07["T07 · Renz (C) · Store & Playback"]
  T02 --> T03
  T02 --> T05
  T03 --> T05
  T04 --> T05
  T02 --> T08["T08 · Bea (D) · Stack & Trace UI"]
  T02 --> T09["T09 · Bea (D) · SVG Diagram & Rules"]
  T05 --> T06["T06 · Ali (B) · Monaco & Result"]
  T05 --> T07
  T05 --> M1["M1 · Engine Gate"]
  T06 --> T10["T10 · Ali (B) · App Integration"]
  T07 --> T10
  T08 --> T10
  T09 --> T10
  M1 --> T10
  T10 --> T11a["T11a · Renz (C) · E2E & Notes"]
  T10 --> T11b["T11b · Joe (A) · Playwright, A11y, Guide"]
  T11b --> T11a
  T11a --> M2["M2 · Release PR to main"]
  T11b --> M2
```

## Start and hand off a task

For coding tasks, check the three [required skills](docs/WORKFLOW.md#required-skills) (`UB-mode`, `Ponytail` Ultra, `TypeScript best practices`). If a skill plugin is missing on your machine, note the warning once and apply the core rules in [AGENTS.md](AGENTS.md#workhorse-rules). Follow the [commit and PR message rules](docs/WORKFLOW.md#commit-and-pr-messages).

1. Check your task's prerequisite PRs in `dev`.
2. Create one fresh branch per task from latest `origin/dev` using `<dev>-v1-<TaskID>` (`jm`, `ali`, `renz`, or `bea`; examples: `jm-v1-T01`, `bea-v1-T02`, `ali-v1-T03`, `renz-v1-T04`; increment to `v2` only for a clean retry of the same task). Never commit directly to `dev` or `main`, and never reuse or combine one branch across two tasks (for example, keep `bea-v1-T08` and `bea-v1-T09` on separate branches).
3. Run tests and builds inside Docker (`docker compose run --rm app npm run ...`) or host `npm` (`Node >= 22`) if Docker is unavailable offline.
4. Open one PR to `dev`. List changes, affected `R1`–`R14` rules, and test results. Attach a screenshot or recording for UI changes.
5. Obtain one teammate PR review and passing checks. For engine changes, the reviewer verifies affected `R1`–`R14` rules against `TxGuard_Studio_Source_of_Truth_Audited.md`. Re-run checks after conflict fixes.
6. Merge into `dev`. Notify the next owner which PR merged, what contract or module it provides, and which task is unlocked.

## P1 · Foundation

| Task | Owner | Model | Deliverable | Inputs needed |
|---|---|---|---|---|
| **T01** | **Dev A (Joe)** | Neon | Vite, strict TypeScript, Vitest, `Dockerfile`, `docker-compose.yml`, `.dockerignore` (Playwright + Node `22` LTS), `.nvmrc` (`22`), `package.json` (`engines.node >= 22`), `package-lock.json`, `.gitignore` (ignoring `.txguard-setup-done`), `src/engine/config.ts`, `src/engine/types.ts`, `src/stores/types.ts` (`SimulationFrame` + panel callbacks), `src/test/setup.ts`, contract test. | `D06`, `D10`, `D11` (approved). |

## P2 · Formal engine and fixtures

| Task | Owner | Model | Work | Start vs. final checks |
|---|---|---|---|---|
| **T02** | **Dev D (Bea)** | Hydrogen | Write `src/test/fixtures/golden.ts` (`G01`–`G21`) and `src/test/fixtures/parser.ts` (`P01`–`P08`, split P08 lowercase cases) with completeness tests. | Start after `T01`. Independent of `T03`–`T05`. |
| **T03** | **Dev B (Ali)** | Neon | Write `src/engine/tokenizer.ts`, `src/engine/diagnostics.ts`, and unit tests. | Start after `T01`; needs `T02` `P01`–`P08` for final pass. |
| **T04** | **Dev C (Renz)** | Neon | Write `src/engine/stack.ts`, `src/engine/transitions.ts`, and unit tests (`R1`–`R14` exhaustive matrix). | Start after `T01`. Independent of `T02`–`T03`. |
| **T05** | **Dev A (Joe)** | Neon | Write `src/engine/validator.ts`, `src/engine/trace.ts`, `src/engine/index.ts`, and integration tests. | Start structure after `T01`; needs `T02`, `T03`, `T04` for full `G01`–`G21` integration. |

**M1 Engine Gate:** After `T02`–`T05` merge to `dev`, **Neon** completes the M1 engine audit in [VERIFICATION.md](docs/VERIFICATION.md) and records teammate approval before `T10` integrates the workspace.

## P3 · Panels and controller

| Task | Owner | Model | Files and responsibility | Start vs. final checks |
|---|---|---|---|---|
| **T06** | **Dev B (Ali)** | Neon | `SequenceEditor.tsx` (`Monaco` + local offline workers + accessible text summary), `ResultPanel.tsx`, typed `src/data/examples.ts` (no `effect` or `examples.json`), and component tests. | Start after `T03`; needs `T05` for full engine tests. |
| **T07** | **Dev C (Renz)** | Neon | `src/stores/simulationStore.ts` (`Zustand`, fixed `1,000`-op boundary cap labeled `APPLICATION LIMIT`, playback timer), `PlaybackControls.tsx`, and tests. | Start after `T01`; needs `T05` for real-trace runs. |
| **T08** | **Dev D (Bea)** | Hydrogen | `StackView.tsx` (bottom-to-top, rightmost top, `GSAP` push/pop animations with `gsap.context()` cleanup and `prefers-reduced-motion` bypass), `TransitionTrace.tsx`, and component tests. | Start immediately after `T01` + `T02` using mock/fixture frames. |
| **T09** | **Dev D (Bea)** | Hydrogen | `StateDiagram.tsx` (inline `<svg>` textbook DPDA diagram highlighting active state, concrete `qRB(x)`/`qRL(x)` target, and `R1`–`R14` rule), `FormalRules.tsx` (15-case accessible table), and component tests. | Start immediately after `T01` + `T02`. |

## P4 · Workspace integration

| Task | Owner | Model | Files and responsibility | Start gate |
|---|---|---|---|---|
| **T10** | **Dev B (Ali)** | Neon | Owns `index.html`, `src/main.tsx`, `src/app/App.tsx`, `src/styles/globals.css`, and `App.test.tsx`. Plain accessible Tailwind HTML controls (no `shadcn/ui`). Connects `T06`–`T09`, verifies synchronized `G08`/`G12` frames, and checks 100-statement navigation responsiveness. Other devs fix only their owned panel files if needed. | `T06`–`T09` + `M1` merged into `dev`. |

## P5 · Browser E2E, docs, and release

| Task | Owner | Model | Deliverable | Start gate |
|---|---|---|---|---|
| **T11b** | **Dev A (Joe)** | Neon | Publish `playwright.config.ts`, `e2e/helpers.ts`, `eslint.config.js`, `.prettierrc.json`, `e2e/playback.spec.ts`, `e2e/offline-accessibility.spec.ts`, and `docs/USER_GUIDE.md`. Check `999`/`1,000`/`1,001` cap edges and offline worker blocking in Docker Playwright. | Prep config/helpers early; final E2E run needs `T10`. |
| **T11a** | **Dev C (Renz)** | Neon | Write `e2e/valid-sequence.spec.ts`, `e2e/rejected-sequence.spec.ts` (using `T11b` helpers), and `docs/PRESENTATION_NOTES.md`. | Draft notes early; E2E specs need `T10` + `T11b` helpers. |

**M2 Release Gate:** Run unit, integration, Docker Playwright E2E, strict TypeScript, ESLint, Prettier, production build, offline check, and accessibility checks on `dev`. Confirm `D09` instructor reconciliation if claiming academic conformance. Complete **Neon** M2 audit and teammate approval, then merge `dev` into `main` for the classroom demo.

Use [PLAN.md](docs/PLAN.md) for full acceptance criteria and [MODULES.md](docs/MODULES.md) for exact file paths.

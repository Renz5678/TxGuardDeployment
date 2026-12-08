# TxGuard Studio

TxGuard Studio is an interactive Deterministic Pushdown Automaton (`DPDA`) workspace for nested transaction boundaries and savepoints. It models `M = (Q, Σ, Γ, δ, q₀, Z₀, F)` with finite identifier set `ID = {a, b, c, d, e}` as a static React, Vite, and strict TypeScript frontend.

TxGuard validates abstract transaction-control sequences (`BEGIN`, `COMMIT`, `SAVE(x)`, `ROLLBACK(x)`, `RELEASE(x)`) in memory. It does not parse SQL, run a backend server, or execute database queries.

## Quick start with Docker (primary environment)

Docker runs Node `22` LTS and Playwright Chromium inside one shared container (`Dockerfile` and `docker-compose.yml`).

1. Build the container image:
   ```bash
   docker compose build
   ```
2. Start the development server on port `5173`:
   ```bash
   docker compose up
   ```
3. Run verification checks inside the container:
   ```bash
   docker compose run --rm app npm run typecheck
   docker compose run --rm app npm run lint
   docker compose run --rm app npm run format:check
   docker compose run --rm app npm test -- --run
   docker compose run --rm app npm run test:coverage
   docker compose run --rm app npm run build
   docker compose run --rm app npm run test:e2e
   ```
4. Serve the built static production preview offline on port `4173`:
   ```bash
   docker compose stop app
   docker compose run --rm -p 127.0.0.1:4173:4173 app npm run preview -- --host 0.0.0.0
   ```

## Offline classroom fallback with host Node

If Docker is unavailable on a demo machine, use Node `22` LTS or newer (`.nvmrc` pins `22`; `package.json` requires `engines.node >= 22`).

1. Install exact lockfile dependencies:
   ```bash
   npm ci
   ```
2. Run checks and build the static bundle:
   ```bash
   npm run typecheck
   npm run lint
   npm run format:check
   npm test -- --run
   npm run build
   ```
3. Preview the built `dist/` application offline:
   ```bash
   npm run preview
   ```

## Available npm scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server on `127.0.0.1:5173`. |
| `npm run typecheck` | Run strict TypeScript checks (`tsconfig.app.json` and `tsconfig.node.json`). |
| `npm run build` | Run `typecheck` and build the static bundle into `dist/`. |
| `npm run check:dist` | Verify `dist/` contains zero Live Ledger chunks or external CDN URLs. |
| `npm run preview` | Serve the production `dist/` bundle locally on port `4173`. |
| `npm run lint` | Run ESLint across engine, UI, and E2E TypeScript files. |
| `npm run format:check` | Verify Prettier formatting (`singleQuote`, LF line endings). |
| `npm test` | Run Vitest unit and component integration tests. |
| `npm run test:coverage` | Run Vitest with V8 branch and line coverage reports. |
| `npm run test:e2e` | Build `dist/` and run Playwright Chromium E2E tests against `127.0.0.1:4173`. |
| `npm run server` | Start the optional Node `22` Live Ledger API on port `4000` (requires `.env` `DATABASE_URL`; see [SUPABASE_GUIDE.md](docs/SUPABASE_GUIDE.md)). |
| `npm run test:e2e:ledger` | Build with `VITE_ENABLE_LIVE_LEDGER=true` and run mocked Playwright Live Ledger E2E tests on port `4174`. |

## Architecture and limits

- **Pure engine (`src/engine/`).** Zero UI, DOM, timer, GSAP, Monaco, or network imports. Implements all `15` formal cases (`R1`–`R14`, splitting `R2` into `R2a` and `R2b`).
- **Offline Monaco editor.** Bundles the Monaco editor worker locally with zero runtime CDN requests, plus an accessible text summary outside Monaco.
- **Defensive application limit (`D08`).** `src/stores/simulationStore.ts` enforces a `1,000`-operation boundary cap before calling `validate()`. Larger inputs return `APPLICATION LIMIT` instead of a formal `REJECTED` verdict.
- **Academic conformance reminder (`D09`).** This application follows audited specification `v1.0.1`. Confirm differences from the 17-page proposal PDF (`SAVE(a)` on `Z₀`, Python, and streaming) with your instructor before final grading.

## Documentation and references

- [User guide](docs/USER_GUIDE.md) for input syntax, panel semantics, diagnostics, and accessibility.
- [Project file guide](docs/README.md) for the full `docs/` reading order.
- [Developer workflow](FOR-DEVS.md) for team assignments, per-task gates, and run-once setup.
- [Decision register](docs/DECISIONS.md) and [verification plan](docs/VERIFICATION.md) for `D01`–`D15` and `M1`/`M2` gates.
- [Audited source of truth (v1.0.1)](TxGuard_Studio_Source_of_Truth_Audited.md) and [group planning brief PDF](output/pdf/TxGuard_Studio_Group_Planning_Brief.pdf).
- [Presentation notes](docs/PRESENTATION_NOTES.md) for the five-part classroom demonstration script and instructor Q&A.
- [Supabase live transaction guard guide](docs/SUPABASE_GUIDE.md) for the optional opt-in PostgreSQL demo (`VITE_ENABLE_LIVE_LEDGER=true`, disabled in default offline builds).

## Team roster

| Role | Developer | Handle | Owned tasks |
|---|---|---|---|
| Dev A | Joe The Mark (Joemarc Jr. D. Castillo) | `jm` | `T01`, `T05`, `T11b` |
| Dev B | Ali The Andrei (Ali L. Tanting) | `ali` | `T03`, `T06`, `T10` |
| Dev C | Renz The Law (Lawrenz Matthew Garcia) | `renz` | `T04`, `T07`, `T11a` |
| Dev D | Bea The Goat (Beatrice R. Carag) | `bea` | `T02`, `T08`, `T09` |

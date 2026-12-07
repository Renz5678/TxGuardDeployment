# Supabase PostgreSQL live transaction guard plan

Updated on 7 December 2026 for decision `D14` in [DECISIONS.md](DECISIONS.md) (built on `feature/supabase-demo` and merged into `dev` via PR #19). See [README.md](README.md) for the full documentation reading order and [SUPABASE_GUIDE.md](SUPABASE_GUIDE.md) for setup instructions.

## Goal and invariants

Demonstrate TxGuard Studio as a **pre-execution DPDA transaction guard** in front of a real **Supabase PostgreSQL** database without breaking the `v1.0.1` offline classroom release on `dev` and `main`.

Preserve these invariants in every phase:

- **Pure formal engine:** Keep `src/engine/` 100% pure TypeScript with zero UI, DOM, timer, network, or database imports. Both the browser and backend call the exact same `tokenize()` and `validate()` functions.
- **Offline default preserved:** When `VITE_ENABLE_LIVE_LEDGER` is unset or `false`, render the exact `v1.0.1` workspace with `0` external network requests so [VERIFICATION.md](VERIFICATION.md) offline checks stay green.
- **Strict execution gate:** Execute PostgreSQL SQL only when the DPDA returns `ACCEPTED · CLOSED`. Block `INPUT_ERROR`, `APPLICATION_LIMIT`, `REJECTED` (`R2b`, `R4`, `R5`, `R12`, `R13`), and `ACCEPTED · OPEN SCOPES` before opening a database transaction (`0` SQL statements sent).
- **Allowlisted actions only:** Never execute arbitrary user SQL. Allow only parameterized `TRANSFER(from, to, amount)` ledger actions alongside formal control commands.
- **Server-only secrets:** Store `DATABASE_URL` in gitignored `.env` for the Node `22` backend only. Never prefix database credentials with `VITE_`.

## Architecture overview

```mermaid
flowchart TD
  subgraph OfflineDefault["Default Build (VITE_ENABLE_LIVE_LEDGER unset)"]
    UI0["TxGuard Studio Workspace (100% offline)"] --> ENG0["src/engine/ (Pure DPDA R1-R14)"]
  end

  subgraph LiveDemo["Optional Live Ledger Mode (VITE_ENABLE_LIVE_LEDGER=true)"]
    UI1["LiveLedgerPanel + ledgerStore"] -->|"1. Control-flow projection"| ENG1["src/engine/ (Client DPDA check)"]
    UI1 -->|"2. POST /api/ledger/execute"| API["server/index.ts (Node 22 node:http :4000)"]
    API -->|"3. Re-validate control lines"| ENG2["src/engine/ (Server DPDA guard)"]
    ENG2 -->|"INPUT_ERROR / REJECTED / OPEN_SCOPES"| BLOCK["422 Blocked (0 SQL queries sent)"]
    ENG2 -->|"ACCEPTED · CLOSED"| TRANS["server/sqlTranslator.ts (Nested BEGIN -> Savepoint)"]
    TRANS -->|"4. Single pg.PoolClient session"| EXEC["server/dbExecutor.ts (BEGIN..COMMIT / ROLLBACK)"]
    EXEC -->|"Session Pooler URI"| PG["Supabase PostgreSQL (demo_accounts)"]
  end
```

## Phase progress tracker

| Phase | Scope | Gate status |
|---|---|---|
| `S01` | Branch setup, `D14`, secrets hygiene, `.env.example`, and Supabase docs | Passed (7 December 2026) |
| `S02` | Pure script projection (`server/ledgerScript.ts`) and SQL translator (`server/sqlTranslator.ts`) | Passed (7 December 2026) |
| `S03` | Supabase SQL schema (`supabase/schema.sql`) and single-session `pg` executor (`server/dbExecutor.ts`) | Passed (7 December 2026) |
| `S04` | Minimal Node `22` `node:http` API (`server/index.ts`) and Vite dev proxy | Passed (7 December 2026) |
| `S05` | Opt-in frontend panel (`LiveLedgerPanel.tsx`, `ledgerStore.ts`, `ledgerApi.ts`, `ledgerExamples.ts`) | Passed (7 December 2026) |
| `S06` | E2E specs (`e2e/live-ledger.spec.ts`), live Supabase dry-run, and final doc updates | Passed (7 December 2026) |

---

## Phase 1 (`S01`) — Branch setup, decision `D14`, secrets hygiene, and docs

### Deliverables

- [x] Create branch `feature/supabase-demo` from `origin/dev`.
- [x] Update `.gitignore` to ignore `.env` and `.env.*` while keeping `.env.example`.
- [x] Create `.env.example` with server-only `DATABASE_URL`, `LEDGER_API_PORT`, and `VITE_ENABLE_LIVE_LEDGER=false`.
- [x] Create `docs/SUPABASE_PLAN.md` and `docs/SUPABASE_GUIDE.md`.
- [x] Record decision `D14` in [DECISIONS.md](DECISIONS.md).
- [x] Link new docs in [README.md](README.md) and register planned module contracts in [MODULES.md](MODULES.md).

### Verification Gate `S01` (must pass before `S02`)

1. Confirm active branch is `feature/supabase-demo`: `git branch --show-current`
2. Confirm Git ignores `.env`: `git check-ignore -v .env`
3. Confirm existing baseline passes inside Docker:
   - `docker compose run --rm app npm run typecheck`
   - `docker compose run --rm app npm run lint`
   - `docker compose run --rm app npm test -- --run`

---

## Phase 2 (`S02`) — Pure script projection and SQL translator (zero DB calls)

### Deliverables

- [x] Add `server/types.ts` with discriminated unions for `AccountName` (`'Alice' | 'Bob' | 'Carol'`), `LedgerAction`, `LedgerStep`, `TranslatedSqlStatement`, and `GuardEvaluationResult`.
- [x] Add `server/ledgerScript.ts` to parse mixed control + `TRANSFER(from, to, amount)` lines, project control lines to `src/engine/index.ts` (`tokenize()` + `validate()`), enforce `MAX_OPERATIONS_LIMIT` (`1,000`), and block non-`ACCEPTED · CLOSED` runs.
- [x] Add `server/sqlTranslator.ts` to translate validated `ALLOWED` scripts to parameterized SQL:
  - Outer `BEGIN` (depth `0 -> 1`) -> `BEGIN`; nested `BEGIN` (depth `>= 1`) -> `SAVEPOINT __tx_scope_<depth>`.
  - `SAVE(x)` -> `SAVEPOINT sp_<x>`; `ROLLBACK(x)` -> `ROLLBACK TO SAVEPOINT sp_<x>`; `RELEASE(x)` -> `RELEASE SAVEPOINT sp_<x>`.
  - Inner `COMMIT` (depth `>= 2`) -> `RELEASE SAVEPOINT __tx_scope_<depth>`; outer `COMMIT` (depth `1 -> 0`) -> `COMMIT`.
  - `TRANSFER(from, to, amount)` -> two parameterized `UPDATE demo_accounts` statements (`$1`, `$2`).
- [x] Update `eslint.config.js` to forbid `pg`, `node:http`, `../services/**`, and `../../server/**` inside `src/engine/**/*.ts`, and add a Node ESLint block for `server/**/*.ts`.
- [x] Include `server/` in `tsconfig.node.json`, `vite.config.ts` Vitest `include`, and `package.json` `format:check`.
- [x] Add unit tests `server/ledgerScript.test.ts` and `server/sqlTranslator.test.ts` covering `G08` + transfers, nested `BEGIN`/`COMMIT` synthetic savepoints, `G06` (`R4`), `G12` (`R12`), `G04` (`R2b`), `G15` (`OPEN_SCOPES`), SQL injection inputs, invalid amounts, and `1,001`-op cap.

### Verification Gate `S02` (must pass before `S03`)

1. `docker compose run --rm app npm run typecheck`
2. `docker compose run --rm app npm run lint`
3. `docker compose run --rm app npm run format:check`
4. `docker compose run --rm app npm test -- --run`

Confirm all `server/` unit tests and all `158` original tests pass.

---

## Phase 3 (`S03`) — Supabase SQL schema and single-session `pg` executor

### Deliverables

- [x] Add `supabase/schema.sql` defining `demo_accounts (name TEXT PRIMARY KEY, balance INTEGER NOT NULL CHECK (balance >= 0))` seeded with `Alice (1000)`, `Bob (500)`, and `Carol (250)`.
- [x] Install `pg` and `@types/pg` and update `package.json` and `package-lock.json`.
- [x] Add `server/dbExecutor.ts` with an injectable `PoolLike` interface implementing `getAccounts`, `resetAccounts`, and `executeGuardedPlan` on one dedicated `pg.PoolClient` (apply `SET LOCAL statement_timeout = '5000ms'` after every top-level `BEGIN`, track `inTransaction` for guaranteed `ROLLBACK` on DB runtime error, guaranteed `client.release()` in `finally`).
- [x] Add `server/dbExecutor.test.ts` with a fake `PoolClient` testing exact query sequence, mid-transaction overdraft rollback (`DB_RUNTIME_ERROR`), and cleanup even when `ROLLBACK` throws.

### Verification Gate `S03` (must pass before `S04`)

1. Rebuild container image: `docker compose build`
2. Run `typecheck`, `lint`, and `npm test -- --run` inside Docker.
3. Run `supabase/schema.sql` in the Supabase SQL Editor and confirm `demo_accounts` holds `Alice (1000)`, `Bob (500)`, and `Carol (250)`.

---

## Phase 4 (`S04`) — Minimal HTTP API server and Vite dev proxy

### Deliverables

- [x] Add `server/index.ts` using Node `22` built-in `node:http` (`createLedgerServer`) with `64 KB` body cap and four routes:
  - `GET /api/ledger/health`
  - `GET /api/ledger/accounts`
  - `POST /api/ledger/reset`
  - `POST /api/ledger/execute` (`422` + `0` DB queries when blocked by DPDA; `200` when committed; `409` on DB runtime rollback; `503` when `DATABASE_URL` is unset)
- [x] Add Vite dev proxy `/api/ledger -> process.env.LEDGER_API_TARGET ?? 'http://127.0.0.1:4000'` in `vite.config.ts`, `npm run server` (`node --env-file-if-exists=.env server/index.ts`) in `package.json`, configurable bind host (`LEDGER_API_HOST`), and port `4000:4000` in `docker-compose.yml`.
- [x] Add `server/index.test.ts` testing `200`, `422` (zero DB calls), `503`, `400`, and `413` on an ephemeral port.

### Verification Gate `S04` (must pass before `S05`)

1. Run `typecheck`, `lint`, `format:check`, and `npm test -- --run` inside Docker.
2. Start `npm run server` with `.env` configured against Supabase Session Pooler and verify:
   - `GET /api/ledger/health` returns `configured: true`.
   - `POST /api/ledger/execute` with `G06` returns `422` and leaves Supabase balances unchanged.
   - `POST /api/ledger/execute` with `G08` + transfers returns `200` and commits updated rows in Supabase.
   - `POST /api/ledger/reset` restores `Alice=1000`, `Bob=500`, `Carol=250`.

---

## Phase 5 (`S05`) — Optional frontend Live Ledger panel

### Deliverables

- [x] Add `src/data/ledgerExamples.ts` with typed presets (`L01/G08`, `L02/G06`, `L03/G12`, `L04/G15`).
- [x] Add `src/services/ledgerApi.ts` gated by `import.meta.env.VITE_ENABLE_LIVE_LEDGER === 'true'`.
- [x] Add `src/stores/ledgerStore.ts` (keep `src/stores/simulationStore.ts` unchanged).
- [x] Add `src/components/ledger/LiveLedgerPanel.tsx` using plain accessible Tailwind HTML controls with **Sync control lines to DPDA Studio**, **Execute via TxGuard**, **Reset Demo Accounts**, live balances, and SQL audit log.
- [x] Conditionally mount `<LiveLedgerPanel />` in `src/app/App.tsx` only when `VITE_ENABLE_LIVE_LEDGER === 'true'`.
- [x] Add `src/stores/ledgerStore.test.ts` and `src/components/ledger/LiveLedgerPanel.test.tsx`.

### Verification Gate `S05` (must pass before `S06`)

1. Run `typecheck`, `lint`, `format:check`, `npm test -- --run`, and `npm run build` inside Docker.
2. Confirm all `158` original tests and all new ledger store/component tests pass.

---

## Phase 6 (`S06`) — E2E verification, live dry-run, and final docs

### Deliverables

- [x] Add `e2e/live-ledger.spec.ts` mocking `/api/ledger/**` via Playwright `page.route` for deterministic offline CI verification of `L02 (G06)` block, `L01 (G08)` execution, **Reset Demo Accounts**, and DPDA sync. Keep `npm run test:e2e` strictly on the offline default build (excluding `live-ledger.spec.ts` when `VITE_ENABLE_LIVE_LEDGER` is unset) and add `npm run test:e2e:ledger` with `VITE_ENABLE_LIVE_LEDGER=true`.
- [x] Update root `README.md`, [USER_GUIDE.md](USER_GUIDE.md), and [PRESENTATION_NOTES.md](PRESENTATION_NOTES.md) on `feature/supabase-demo` with concise opt-in pointers to [SUPABASE_GUIDE.md](SUPABASE_GUIDE.md).

### Verification Gate `S06` (final sign-off)

1. Run full offline Docker verification (default build with `VITE_ENABLE_LIVE_LEDGER` unset):
   - `docker compose build`
   - `docker compose run --rm app npm run typecheck`
   - `docker compose run --rm app npm run lint`
   - `docker compose run --rm app npm run format:check`
   - `docker compose run --rm app npm run test:coverage -- --maxWorkers=2`
   - `docker compose run --rm app npm run build`
   - `docker compose run --rm app npm run test:e2e`
2. Confirm `e2e/offline-accessibility.spec.ts` passes with `0` external network requests and engine branch coverage stays `>= 95%`.
3. Complete the live Supabase walkthrough (`L02`, `L03`, `L04` blocked; `L01` committed in Supabase Table Editor; reset verified).
4. Confirm `git diff` contains zero credentials and zero non-pure imports in `src/engine/`.

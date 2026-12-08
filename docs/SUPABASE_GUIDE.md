# Supabase PostgreSQL live transaction guard guide

This guide explains how to configure, run, and verify the optional **Supabase PostgreSQL Live Transaction Guard Demo** (`D14` in [DECISIONS.md](DECISIONS.md), merged into `dev` via PR #19). For phase deliverables and gates, read [SUPABASE_PLAN.md](SUPABASE_PLAN.md). For the full documentation reading order, read [README.md](README.md).

> Note: This feature is opt-in. Default builds keep `VITE_ENABLE_LIVE_LEDGER` unset so the core `v1.0.1` workspace runs 100% offline with zero external network requests.

## How TxGuard guards PostgreSQL

TxGuard acts as a **pre-execution gatekeeper** in front of Supabase PostgreSQL:

1. You write a demo script that pairs formal DPDA control commands (`BEGIN`, `COMMIT`, `SAVE(x)`, `ROLLBACK(x)`, `RELEASE(x)`) with safe allowlisted ledger actions (`TRANSFER(Alice, Bob, 200)`).
2. Both the frontend and the Node `22` backend extract the **control-flow projection** (control commands only) and run the pure `src/engine/` validator (`tokenize()` and `validate()`).
3. If the DPDA returns `INPUT_ERROR`, `APPLICATION_LIMIT`, `REJECTED` (`R2b`, `R4`, `R5`, `R12`, or `R13`), or `ACCEPTED · OPEN SCOPES`, the server blocks the request with HTTP `422` and sends `0` SQL statements to PostgreSQL.
4. Only `ACCEPTED · CLOSED` sequences proceed. The server translates the validated steps into parameterized SQL on one dedicated `pg.PoolClient` session and commits or rolls back atomically.

### Why nested `BEGIN` uses synthetic savepoints

PostgreSQL does not support nested `BEGIN` statements natively (a second `BEGIN` emits a warning instead of opening a nested scope). To preserve TxGuard's `R1`/`R3` nesting semantics in PostgreSQL, `server/sqlTranslator.ts` translates depth deterministically:

| TxGuard command | Nesting depth | PostgreSQL SQL emitted |
|---|---|---|
| `BEGIN` | `0 -> 1` | `BEGIN` |
| `BEGIN` | `>= 1` | `SAVEPOINT __tx_scope_<depth>` |
| `SAVE(x)` | `>= 1` | `SAVEPOINT sp_<x>` |
| `ROLLBACK(x)` | `>= 1` | `ROLLBACK TO SAVEPOINT sp_<x>` |
| `RELEASE(x)` | `>= 1` | `RELEASE SAVEPOINT sp_<x>` |
| `COMMIT` | `>= 2` | `RELEASE SAVEPOINT __tx_scope_<depth>` |
| `COMMIT` | `1 -> 0` | `COMMIT` |
| `TRANSFER(from, to, amount)` | `>= 1` | Two parameterized `UPDATE demo_accounts` statements (`$1`, `$2`) |

## Step 1 — Create the Supabase project and schema

1. Create a free PostgreSQL project at Supabase.
2. Open **Project Settings -> Database -> Connection string** (or **Connect -> Session pooler**).
3. Copy the **Session Pooler** URI (port **`5432`**).
   - Do **not** use the Transaction Pooler URI (port `6543`). Multi-statement `BEGIN` and `SAVEPOINT` sequences require session affinity on port `5432`.
   - Do **not** use the browser PostgREST REST API for multi-step transactions, because each HTTP REST request auto-commits independently.
4. Open the **SQL Editor** in Supabase and run `supabase/schema.sql` to create and seed `demo_accounts`:
   - `Alice`: `1000`
   - `Bob`: `500`
   - `Carol`: `250`

## Step 2 — Configure local `.env` safely

1. Copy `.env.example` to `.env` at the repository root.
2. Replace `DATABASE_URL` in `.env` with your Supabase **Session Pooler** URI (port `5432`).
3. Keep `LEDGER_API_PORT=4000`.
4. Keep `VITE_ENABLE_LIVE_LEDGER=false` in `.env` so default `npm run build` bundles remain 100% offline. Pass `VITE_ENABLE_LIVE_LEDGER=true` in the shell when starting `npm run dev` for the Live Ledger panel.

### Security rules

- Never commit `.env` to Git (`.gitignore` excludes `.env` and `.env.*`).
- Never prefix `DATABASE_URL` or any Supabase service-role key with `VITE_`. Vite embeds `VITE_*` variables into public browser bundles.
- Never execute raw user SQL. Only allowlisted `TRANSFER(from, to, amount)` actions with parameterized `$1`/`$2` queries are accepted.
- On untrusted or shared campus Wi-Fi, append `?sslmode=verify-full` to `DATABASE_URL` and set `NODE_EXTRA_CA_CERTS` to Supabase's root CA certificate file so TLS verifies the server certificate.
- Keep port `4000` bound to localhost (`127.0.0.1:4000:4000`). The server rejects cross-origin `POST` requests (`403`) and non-JSON `Content-Type` (`415`).

## Step 3 — Run the backend and frontend

### Host Node (`>= 22`)

1. Start the guarded API server on port `4000`:
   ```powershell
   npm run server
   ```
2. In a second terminal, start the frontend with the opt-in Live Ledger panel enabled:
   ```powershell
   $env:VITE_ENABLE_LIVE_LEDGER="true"; npm run dev
   ```
3. Open `http://localhost:5173`. Vite proxies `/api/ledger/*` requests to `http://127.0.0.1:4000`.

### Docker

1. Rebuild the container image so `pg` is installed inside Docker:
   ```powershell
   docker compose build
   ```
2. Start the backend server in one terminal (named on the Compose network and bound to host localhost only):
   ```powershell
   docker compose run --rm --name txguard-ledger -p 127.0.0.1:4000:4000 app npm run server
   ```
3. Start the frontend in a second terminal with `VITE_ENABLE_LIVE_LEDGER=true` and `LEDGER_API_TARGET` pointing to the backend container over the Compose network:
   ```powershell
   docker compose run --rm -p 127.0.0.1:5173:5173 -e VITE_ENABLE_LIVE_LEDGER=true -e LEDGER_API_TARGET=http://txguard-ledger:4000 app npm run dev -- --host 0.0.0.0
   ```

## Step 4 — Demo scenarios to verify

- **Blocked commit (`L02 / G06`):** `BEGIN`, `TRANSFER`, `SAVE(a)`, `COMMIT` -> blocked with `422` (`R4`), `0` SQL statements sent, Supabase balances unchanged.
- **Blocked cross-scope rollback (`L03 / G12`):** inner `ROLLBACK(a)` blocked with `422` (`R12`), `0` SQL statements sent.
- **Blocked unclosed transaction (`L04 / G15`):** `BEGIN`, `SAVE(a)` blocked with `422` (`ACCEPTED · OPEN SCOPES` is not allowed to hold live DB locks).
- **Valid guarded commit (`L01 / G08`):** `BEGIN`, transfer, `SAVE(a)`, intermediate transfers, `SAVE(b)`, `ROLLBACK(a)` (undoes intermediate transfers in real PostgreSQL), `RELEASE(a)`, `COMMIT` -> returns `200` and persists final balances in Supabase `demo_accounts`.
- **Reset:** Click **Reset Demo Accounts** (`POST /api/ledger/reset`) to restore `Alice=1000`, `Bob=500`, `Carol=250`.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `GET /api/ledger/health` shows `configured: false` or `503` | `DATABASE_URL` is missing in `.env`. | Add your Supabase Session Pooler URI to `.env` and restart `npm run server`. |
| TLS / SSL handshake failure connecting to Supabase | Connection string lacks SSL or pooler host rejects plain TCP. | Ensure SSL is enabled (`sslmode=require` or `pg` SSL config) and verify host/password in Supabase settings. |
| `SAVEPOINT` error on pooler | Connected to Transaction Pooler (`6543`) instead of Session Pooler (`5432`). | Switch `DATABASE_URL` to the Supabase Session Pooler URI on port `5432`. |
| HTTP `422` on `/api/ledger/execute` | Expected DPDA guard block (`INPUT_ERROR`, `REJECTED`, `APPLICATION_LIMIT`, or `OPEN_SCOPES`). | Inspect the returned rule (`R2b`/`R4`/`R5`/`R12`/`R13`) and sync control lines into DPDA Studio to step through the trace. |
| HTTP `409` on `/api/ledger/execute` | PostgreSQL runtime error (for example, `CHECK (balance >= 0)` overdraft). | Confirm the transaction rolled back cleanly; this is a database data constraint, not a DPDA rejection. |

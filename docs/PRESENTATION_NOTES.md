# TxGuard Studio presentation notes

Status: `READY FOR M2 WALKTHROUGH (verified against audited v1.0.1, locked D01–D15, production dist/ Playwright E2E specs, and teammate dry-run completed by Joe on 8 December 2026).`

Use this script to deliver the five-part classroom demonstration for **COSC 302 — Automata and Language Theory** (PUP Manila, A.Y. 2026–2027). All terms match [GLOSSARY.md](GLOSSARY.md). All formal rules and fixtures match [TxGuard_Studio_Source_of_Truth_Audited.md](../TxGuard_Studio_Source_of_Truth_Audited.md) (§§3–4, §10.2, §15) and [DECISIONS.md](DECISIONS.md). See [the project file guide](README.md) for the full documentation set.

## Pre-demo setup checklist

1. Verify the classroom machine runs the released `main` branch after the `M2` release gate passes (see [USER_GUIDE.md](USER_GUIDE.md) and [README.md](../README.md)).
2. Start the offline static preview with Docker (`docker compose stop app`, `docker compose run --rm app npm run build`, then `docker compose run --rm -p 127.0.0.1:4173:4173 app npm run preview -- --host 0.0.0.0`) or host Node `>= 22` (`npm run build && npm run preview`).
3. Confirm the app loads locally with zero external network calls (local `Monaco` workers, inline `<svg>` diagram, and local styles).
4. Confirm you can step with `Next transition`, `Next statement`, `Previous`, `Reset`, and `Play` / `Pause`, and that clicking any trace row seeks both the stack and the state diagram to the same playback frame.
5. Verify the `D09` instructor reconciliation status in [DECISIONS.md](DECISIONS.md#d09---governing-academic-proposal) before making any academic conformance claim.

## Five-part classroom demo script (Source §15.1)

### Part 1 — Introduce the formal DPDA model (~2 minutes)

State the product pitch clearly: **TxGuard Studio is a visual pre-execution validator for an abstract control language.** It is **not** a SQL parser, SQL executor, or database engine.

Click **DPDA** in the header (and scroll to **Formal Transition Rules (R1–R14)** below) to show all formal states and present the septuple:

`M = (Q, Σ, Γ, δ, q₀, Z₀, F)` with finite identifier set `ID = {a, b, c, d, e}` (`D06`).

| Component | Definition | Count |
|---|---|---|
| `Q` | `{q₀, qreject} ∪ {qRB(x), qRL(x) : x ∈ ID}` | `12` states (`2 + 2|ID|`) |
| `Σ` | `{BEGIN, COMMIT} ∪ {SAVE(x), RELEASE(x), ROLLBACK(x) : x ∈ ID}` | `17` input symbols |
| `Γ` | `{Z₀, B} ∪ {S(x) : x ∈ ID}` | `7` stack symbols |
| `δ` | Partial transition function covering `R1`–`R14` (`15` labeled cases: `R2a` and `R2b` are distinct) | `15` labeled cases |
| Start / bottom / accepting | Start state `q₀`, bottom marker `Z₀` (never popped), accepting set `F = {q₀}` | Final-state acceptance |

Explain two visual conventions before running any input:

- **Bottom-to-top stack:** `Z₀` stays on the left (bottom), and the rightmost symbol is the current stack top.
- **Playback frame indexing:** Frame `0` is always the initial configuration `(q₀, [Z₀])` before any transition fires. Frame `k` (`k >= 1`) shows the configuration after transition `step = k`.

### Part 2 — Valid closed sequence (`G08`, ~2.5 minutes)

Load or enter `G08`:

```text
BEGIN
SAVE(a)
SAVE(b)
ROLLBACK(a)
RELEASE(a)
COMMIT
```

Click **Validate**. Note that the overall result banner shows **`ACCEPTED · CLOSED`** while playback starts at **Frame `0`** (`q₀`, `[Z₀]`). If **DPDA** or **Trace** are not open yet, click **Inspect in DPDA** and **Open Trace** (or toggle **DPDA** and **Trace** in the header, and optionally **Expand diagram** for full-width projection).

Step through with **Next transition** to show that one statement (`ROLLBACK(a)` or `RELEASE(a)`) expands into separate input and **epsilon move** (`ε`) events:

| Frame | Line | Input / `ε` | Rule | After state | After stack (bottom → top) | Point to say aloud |
|---|---|---|---|---|---|---|
| `0` | — | — | — | `q₀` | `[Z₀]` | Initial accepting configuration before any transition. |
| `1` | `1` | `BEGIN` | `R1` | `q₀` | `[Z₀, B]` | Pushes transaction boundary `B`. |
| `2` | `2` | `SAVE(a)` | `R2a` | `q₀` | `[Z₀, B, S(a)]` | Pushes savepoint `S(a)` inside active scope. |
| `3` | `3` | `SAVE(b)` | `R2a` | `q₀` | `[Z₀, B, S(a), S(b)]` | Pushes newer savepoint `S(b)` above `S(a)`. |
| `4` | `4` | `ROLLBACK(a)` | `R6` | `qRB(a)` | `[Z₀, B, S(a), S(b)]` | Consumes input and enters concrete target state `qRB(a)` without popping yet. |
| `5` | `4` | `ε` | `R9` | `qRB(a)` | `[Z₀, B, S(a)]` | Epsilon move pops newer non-matching `S(b)` and stays in `qRB(a)`. |
| `6` | `4` | `ε` | `R8` | `q₀` | `[Z₀, B, S(a)]` | Epsilon move finds `S(a)`, **retains** `S(a)`, and returns to `q₀`. |
| `7` | `5` | `RELEASE(a)` | `R7` | `qRL(a)` | `[Z₀, B, S(a)]` | Enters concrete release search state `qRL(a)`. |
| `8` | `5` | `ε` | `R10` | `q₀` | `[Z₀, B]` | Epsilon move finds `S(a)`, **pops** `S(a)`, and returns to `q₀`. |
| `9` | `6` | `COMMIT` | `R3` | `q₀` | `[Z₀]` | Top is `B`, so `COMMIT` pops `B`. Stack returns to `[Z₀]`. |

Optional button demo: click **Reset**, click **Next statement** three times to reach Frame `3`, then click **Next statement** once more to show that line `4` jumps directly across `R6 → R9 → R8` to Frame `6`, grouping by physical line `4`.

### Part 3 — Strict commit restriction (`G06`, ~1.5 minutes)

Load or enter `G06`:

```text
BEGIN
SAVE(a)
COMMIT
```

Click **Validate** and step to Frame `3`:

| Frame | Line | Input | Rule | After state | After stack | Diagnostic |
|---|---|---|---|---|---|---|
| `0` | — | — | — | `q₀` | `[Z₀]` | — |
| `1` | `1` | `BEGIN` | `R1` | `q₀` | `[Z₀, B]` | — |
| `2` | `2` | `SAVE(a)` | `R2a` | `q₀` | `[Z₀, B, S(a)]` | — |
| `3` | `3` | `COMMIT` | `R4` | `qreject` | `[Z₀, B, S(a)]` | `OPEN_SAVEPOINT_BLOCKS_COMMIT` |

Key point to say aloud:

- `COMMIT` succeeds **only** when transaction boundary `B` is on top (`R3`).
- Real SQL engines often allow `COMMIT` with open savepoints by releasing them implicitly. TxGuard intentionally rejects this under `R4` so learners must explicitly release savepoints before committing.
- Click the diagnostic line link to show the editor focusing physical line `3`.

### Part 4 — Scope isolation and preserved partial unwind (`G12`, ~2.5 minutes)

Load or enter `G12`:

```text
BEGIN
SAVE(a)
BEGIN
SAVE(b)
ROLLBACK(a)
```

Click **Validate** and step through Frames `0`–`7`:

| Frame | Line | Input / `ε` | Rule | After state | After stack | Point to say aloud |
|---|---|---|---|---|---|---|
| `0` | — | — | — | `q₀` | `[Z₀]` | Initial stack. |
| `1` | `1` | `BEGIN` | `R1` | `q₀` | `[Z₀, B]` | Outer transaction scope opens. |
| `2` | `2` | `SAVE(a)` | `R2a` | `q₀` | `[Z₀, B, S(a)]` | `S(a)` belongs to the outer scope. |
| `3` | `3` | `BEGIN` | `R1` | `q₀` | `[Z₀, B, S(a), B]` | Nested `BEGIN` pushes a second boundary `B`. |
| `4` | `4` | `SAVE(b)` | `R2a` | `q₀` | `[Z₀, B, S(a), B, S(b)]` | `S(b)` belongs to the inner scope. |
| `5` | `5` | `ROLLBACK(a)` | `R6` | `qRB(a)` | `[Z₀, B, S(a), B, S(b)]` | Begins rollback search for `a` from inner scope. |
| `6` | `5` | `ε` | `R9` | `qRB(a)` | `[Z₀, B, S(a), B]` | Pops inner savepoint `S(b)` while searching downward. |
| `7` | `5` | `ε` | `R12` | `qreject` | `[Z₀, B, S(a), B]` | Hits inner boundary `B` and rejects (`ROLLBACK_TARGET_NOT_IN_SCOPE`). |

Emphasize two critical invariants:

1. **A search never crosses `B`:** Even though `S(a)` exists lower on the stack, inner boundary `B` isolates the nested scope. `R12` (and `R13` for `RELEASE`) rejects at `B` or `Z₀` without popping `B`.
2. **Partial pops stay removed after rejection:** `S(b)` was popped at Frame `6` and is **not** restored at Frame `7`. Click **Previous** to Frame `6` and back to Frame `7` to explain that playback reads immutable snapshots rather than reverse-executing the automaton.

### Part 5 — Final-state acceptance of valid prefixes (`G15`, ~1.5 minutes)

Load or enter `G15`:

```text
BEGIN
SAVE(a)
```

Click **Validate** and step to Frame `2`:

| Frame | Line | Input | Rule | After state | After stack | Verdict |
|---|---|---|---|---|---|---|
| `0` | — | — | — | `q₀` | `[Z₀]` | — |
| `1` | `1` | `BEGIN` | `R1` | `q₀` | `[Z₀, B]` | — |
| `2` | `2` | `SAVE(a)` | `R2a` | `q₀` | `[Z₀, B, S(a)]` | `ACCEPTED · OPEN SCOPES` |

Key points to say aloud:

- Acceptance is by **final state `F = {q₀}`**, not empty stack.
- An empty-stack DPDA `N(M)` can recognize only **prefix-free** languages, so it could not accept both `BEGIN; COMMIT` and `BEGIN; COMMIT; BEGIN; COMMIT`.
- Because every completed valid statement returns the machine to `q₀`, valid unfinished prefixes are mathematically accepted. The UI marks `ACCEPTED · OPEN SCOPES` as informational (1 open transaction, 1 open savepoint), never red or failed.
- Also note the zero-token case (`G01`): empty input starts and ends in `q₀` with `[Z₀]` (Frame `0` only, `ACCEPTED · CLOSED`).

## Presenter talking points and likely instructor questions (Source §15.2)

| Question or topic | Concise answer grounded in formal spec |
|---|---|
| **Why not a boolean `inTransaction` flag?** | A single flag cannot count nested `BEGIN` scopes or preserve LIFO savepoint order. A pushdown stack is required to track arbitrary nesting depth and unwind savepoints cleanly. |
| **Why do nested boundaries and savepoints need LIFO checks?** | Each `BEGIN` pushes a boundary `B`. Savepoints sit above their scope's `B`, and duplicate names (`G14`, `G21`) deterministically match the **nearest** topmost `S(x)`. |
| **How do ε moves stay deterministic in a DPDA?** | In every `(state, stack top)` pair, input moves and ε moves never compete. `q₀` and `qreject` consume input only; `qRB(x)` and `qRL(x)` take ε moves only until returning to `q₀` or `qreject`. |
| **How do `ROLLBACK(x)` and `RELEASE(x)` differ?** | Both pop newer savepoints (`R9` / `R11`). At matching `S(x)`, `ROLLBACK(x)` **retains** `S(x)` (`R8`, so `G10` later fails `COMMIT` with `R4`), while `RELEASE(x)` **pops** `S(x)` (`R10`, so `G07` can `COMMIT` with `R3`). |
| **What does `R14` do in `qreject`?** | `qreject` is terminal and absorbing. Formally, `R14` consumes any remaining input symbol `a ∈ Σ` on any top `X ∈ Γ` while staying in `qreject` with the stack unchanged (no ε move). The UI halts normal validation on the first rejecting event because `qreject` cannot return to `q₀`; `R14` is directly verified by unit tests across all `Σ × Γ` pairs. |
| **Why does this differ from PostgreSQL / MySQL / SQLite?** | TxGuard models an abstract transaction-control language, not native SQL. Real SQL engines parse full SQL grammar, allow implicit savepoint cleanup on `COMMIT`, and handle nested transactions differently. |

## Status boundaries and known limitations

Always keep these four non-acceptance categories clearly distinct during Q&A:

- **`REJECTED` (formal DPDA rejection):** Reached `qreject` via `R2b`, `R4`, `R5`, `R12`, or `R13` on valid alphabet symbols.
- **`INPUT ERROR` (tokenizer error, not a DPDA rule):** Source text does not match source §4 uppercase syntax or `ID = {a, b, c, d, e}` (for example `SAVEPOINT a`, `SAVE(z)`, `COMMIT;`, `begin`, or `SAVE(A)`). Partial programs never execute.
- **`APPLICATION LIMIT` (`D08`, not a DPDA language rule):** The theoretical stack is unbounded, but `simulationStore.ts` caps runs at `1,000` operations before `validate()` so `O(T × D)` full-stack snapshots stay responsive in the browser (guaranteeing at most `1,000` pushed frames / `1,001` stack symbols including `Z₀`).
- **`SOFTWARE ERROR`:** Unexpected internal defect caught at the boundary and never disguised as `REJECTED`.

### Open academic reconciliation reminder (`D09`)

Per [DECISIONS.md](DECISIONS.md#d09---governing-academic-proposal), TxGuard Studio is implemented against **audited v1.0.1** in TypeScript (including `R2b` rejecting `SAVE(x)` on `Z₀`, `ID = {a, b, c, d, e}`, and in-memory full-sequence validation). An alternate 17-page proposal PDF differs on `SAVE(a)` on `Z₀`, Python, and streaming deliverables. Confirm with the instructor which document governs final grading before claiming strict conformance to that 17-page PDF.

### Optional live PostgreSQL extension (`D14`)

If you want to show TxGuard blocking invalid transactions before they reach a real **Supabase PostgreSQL** database (`L02/G06`, `L03/G12`, `L04/G15` blocked with `422` and `0` SQL statements; `L01/G08` committed with `200`), follow the opt-in walkthrough in [SUPABASE_GUIDE.md](SUPABASE_GUIDE.md). Keep `VITE_ENABLE_LIVE_LEDGER` unset for the core offline classroom presentation.

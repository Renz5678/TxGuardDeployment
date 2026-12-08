# TxGuard Studio user guide

TxGuard Studio validates sequences in an abstract transaction-control language. It animates a deterministic pushdown automaton (`DPDA`) in the browser from a fixed formal model `M = (Q, Σ, Γ, δ, q₀, Z₀, F)`.

## Scope and SQL differences

TxGuard Studio is an educational automaton workbench. It does not parse SQL, connect to a database, or execute queries. Never treat a verdict as a database integrity guarantee.

TxGuard differs from production SQL engines in five important ways:

- **Finite identifiers.** Savepoint names must belong to `ID = {a, b, c, d, e}`.
- **Strict transaction scope for savepoints.** `SAVE(x)` requires an active transaction boundary `B`. Rule `R2b` rejects `SAVE(x)` directly on bottom marker `Z₀`.
- **Savepoints block commit.** `COMMIT` requires `B` at the top of the stack (`R3`). Rule `R4` rejects `COMMIT` if a savepoint `S(y)` sits on top.
- **Partial pops stay removed after rejection.** When `ROLLBACK(x)` or `RELEASE(x)` pops newer savepoints and then hits `B` or `Z₀` (`R12` or `R13`), the popped savepoints remain removed.
- **Valid unfinished prefixes are accepted.** Any run that finishes in `q₀` with no errors is `ACCEPTED`. If `B` or `S(x)` symbols remain above `Z₀`, the closure is `OPEN SCOPES` rather than `CLOSED`.

## Input notation

Enter one abstract command per physical line inside **Transaction Sequence Editor**. Commands are case-sensitive and must use uppercase letters:

| Command | Meaning | Stack precondition in `q₀` |
|---|---|---|
| `BEGIN` | Start a new transaction scope | Any legal top symbol (`R1`) |
| `COMMIT` | Close the current transaction scope | Top symbol must be `B` (`R3`) |
| `SAVE(x)` | Create savepoint `x` in `ID = {a, b, c, d, e}` | Top symbol must be `B` or `S(y)` (`R2a`) |
| `ROLLBACK(x)` | Unwind newer savepoints and keep nearest `S(x)` | Any legal top symbol (`R6`, then `ε` search) |
| `RELEASE(x)` | Unwind newer savepoints and remove nearest `S(x)` | Any legal top symbol (`R7`, then `ε` search) |

Follow these formatting rules when you type a sequence:

1. Put at most one command on each line.
2. Add optional spaces or tabs before or after a command.
3. Leave blank lines anywhere. TxGuard keeps the original physical line numbers in diagnostics and trace events.
4. End the file with LF, CRLF, or no trailing newline.
5. Omit semicolons, lowercase keywords (`begin`), uppercase savepoint names (`SAVE(A)`), and unknown identifiers (`SAVE(z)`).

If any line violates these rules, the tokenizer reports `INPUT ERROR` and refuses to validate a partial program.

## Step-by-step workspace walkthrough

By default, TxGuard Studio opens in a sequence-first view showing only **Transaction Sequence Editor** and **Validation Result**. Open the optional **DPDA** (state diagram, stack, and playback controls) or **Trace** panels anytime from the header toggles or the post-validation **Inspect in DPDA** / **Open Trace** buttons.

1. Select a sample in **Example sequence** and click **Load example** (for example, `G08 · Rollback, release, and commit`).
2. Review or edit the text in **Transaction Sequence Editor**.
3. Click **Validate**, or press `Ctrl+Enter` (`Command+Enter` on macOS) inside the editor.
4. Read the overall verdict in **Validation Result**, which stays separate from the **Selected playback frame** summary below it.
5. Click **Inspect in DPDA** (or the header **DPDA** toggle) to open the DPDA diagram, **Frame stack**, and **Playback Controls**:
   - **Reset** returns to Frame `0` (`q₀`, `[Z₀]`) without clearing your source text.
   - **Previous** moves back one recorded transition event.
   - **Next transition** advances one recorded transition event, including every individual epsilon (`ε`) move.
   - **Next statement** finishes the current physical source line (or steps through the next source line), grouping all `ε` moves triggered by that line.
   - **Play** and **Pause** toggle timed playback across recorded frames.
   - **Seek frame** drags directly to any frame between `0` and the final event.
   - **Expand diagram** expands the DPDA to full width for presentation; click **Restore diagram** to return.
6. Click **Open Trace** (or the header **Trace** toggle) to inspect **Transition trace**, and click any event row to jump directly to that frame.
7. Click a **Line N** button inside **Validation Result** to focus and reveal that physical line in the editor.

Whenever you edit the editor text or click **Load example**, TxGuard immediately stops active playback and clears the previous verdict, trace, and highlights. This ensures you never confuse an old verdict with new text.

## Understanding the panels

### Validation Result

TxGuard separates formal DPDA outcomes from input and runtime failures:

- **Not yet validated.** Initial or edited state before you click **Validate**.
- **ACCEPTED · CLOSED.** All commands succeeded, and the final stack is `[Z₀]`.
- **ACCEPTED · OPEN SCOPES.** All commands succeeded in `q₀`, and open transactions or savepoints remain on the stack. TxGuard displays the open transaction count and open savepoint count.
- **REJECTED.** A formal transition moved the DPDA into `qreject`. TxGuard displays the rejecting rule (`R2b`, `R4`, `R5`, `R12`, or `R13`), the physical source line, the explanation, and the remaining stack.
- **INPUT ERROR.** One or more lines failed tokenization. Fix every listed line before validating again.
- **APPLICATION LIMIT.** The input exceeded `1,000` operations. See the application limit section below.
- **SOFTWARE ERROR.** An unexpected internal failure occurred. This is not a formal DPDA rejection.

### DPDA State Diagram and Formal Transition Rules

The **DPDA State Diagram** shows all formal states: accepting start state `q₀` (double circle), rollback search `qRB(x)`, release search `qRL(x)`, and absorbing trap state `qreject` (with `R14`). During a rollback or release search, the diagram displays the concrete savepoint identifier `x` from `ID = {a, b, c, d, e}`.

The **Formal Transition Rules (R1–R14)** table lists all `15` transition cases (`R2` splits into `R2a` and `R2b`), including absorbing trap rule `R14`. The row for the selected frame's fired rule is highlighted and marked `Active`.

### Frame stack and Transition trace

The **Frame stack** panel orders symbols from bottom to top (`Z₀` at the left, current top at the right). Above `40` symbols, the panel keeps `Z₀` and the newest `24` symbols visible and summarizes hidden middle entries.

The **Transition trace** panel lists every `Input` move and `ε move` in order, with its `1`-based step number, rule ID, triggering physical line, state change, stack delta, and plain-language explanation. Runs with more than `200` events display `100`-step windows with **Previous 100** and **Next 100** buttons.

## Diagnostic catalog

| Code | Origin | Message meaning |
|---|---|---|
| `INVALID_STATEMENT_NOTATION` | Input notation | Line does not match `BEGIN`, `COMMIT`, or `ACTION(id)`. |
| `UNSUPPORTED_SAVEPOINT_ID` | Input notation | Identifier is not in `ID = {a, b, c, d, e}`. |
| `NO_ACTIVE_TRANSACTION_FOR_SAVE` | `R2b` | `SAVE(x)` requires an active transaction boundary `B`. |
| `OPEN_SAVEPOINT_BLOCKS_COMMIT` | `R4` | Release open savepoints in the current scope before `COMMIT`. |
| `NO_ACTIVE_TRANSACTION_FOR_COMMIT` | `R5` | `COMMIT` has no open transaction boundary `B`. |
| `ROLLBACK_TARGET_NOT_IN_SCOPE` | `R12` | Target `S(x)` was not found before the current boundary `B` or `Z₀`. |
| `RELEASE_TARGET_NOT_IN_SCOPE` | `R13` | Target `S(x)` was not found before the current boundary `B` or `Z₀`. |

## Application limit (1,000 operations)

In formal theory, a pushdown automaton has an unbounded stack. To keep browser playback and stack snapshots responsive, TxGuard checks the tokenized operation count before calling the pure DPDA validator.

- Inputs with `1,000` or fewer operations run through the DPDA normally.
- Inputs with `1,001` or more operations stop with **APPLICATION LIMIT** (`operations / 1,000 ops`).

This cap is a defensive UI boundary under decision `D08`, not a language rejection rule.

## Keyboard navigation and accessibility

- **Skip link.** Press `Tab` on load to reach **Skip to workspace** and jump straight to `#main-workspace`.
- **Exit the editor.** Monaco runs with `tabFocusMode` enabled, so pressing `Tab` or `Shift+Tab` moves keyboard focus out of the editor instead of inserting tab characters.
- **Quick validate.** Press `Ctrl+Enter` (`Command+Enter` on macOS) inside the editor to run validation.
- **Screen-reader summary.** An accessible **Editor status summary** region sits outside Monaco and announces line counts, active playback lines, rejection details, and focused lines.
- **Reduced motion.** When `prefers-reduced-motion: reduce` is active, **Frame stack** skips `GSAP` animations while keeping exact text feedback.
- **Narrow screens.** On mobile viewports, panels stack vertically, and the diagram and rules tables scroll inside their own containers without clipping page controls.

## Offline operation and known limitations

TxGuard bundles the Monaco editor worker, Tailwind CSS, GSAP, and SVG graphics locally inside `dist/`. The default build makes zero external network requests at runtime and works offline from a local preview server.

**Optional Supabase live transaction guard (`D14`).** Setting `VITE_ENABLE_LIVE_LEDGER=true` enables an opt-in **Live Supabase Transaction Guard** panel backed by a local Node `22` API server (`npm run server`). See [SUPABASE_GUIDE.md](SUPABASE_GUIDE.md) for setup instructions.

**Academic conformance note (`D09`).** TxGuard Studio implements the audited `v1.0.1` specification in [TxGuard Studio Source of Truth](../TxGuard_Studio_Source_of_Truth_Audited.md) (`ID = {a, b, c, d, e}`, `R2b` rejecting `SAVE(x)` on `Z₀`, pure TypeScript engine). Reconcile any differences against the 17-page course proposal PDF with your instructor before final grading.

See [the project file guide](README.md) for the full documentation index.

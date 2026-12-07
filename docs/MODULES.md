# File contracts and pseudocode

File contracts are APPROVED under `D10` and revised on 25 November 2026 for balanced decisions (`D01`–`D13`). Phase `P1` (`T01`) is authorized; downstream tasks follow per-task gates in [FOR-DEVS.md](../FOR-DEVS.md). Read source §6.2 for trace field names.

## Project layout

```text
TxGuard/
  AGENTS.md
  FOR-DEVS.md                   Balanced 4-dev roster, per-task gates, run-once setup
  TxGuard_Studio_Source_of_Truth_Audited.md
  README.md                     Planned install/Docker/demo instructions (T11b)
  Dockerfile                    Playwright + Node 22 LTS team image (T01)
  docker-compose.yml            Primary container service for dev/test/E2E (T01)
  .dockerignore                 Exclude host node_modules, dist, .git (T01)
  .nvmrc                        Pin Node 22 LTS for host fallback (T01)
  .gitattributes                Enforce LF line endings across OS checkouts
  .gitignore                    Ignore node_modules, dist, reports, .txguard-setup-done (T01)
  package.json                  Dependencies and engines.node >= 22 (T01)
  package-lock.json             Locked npm versions (T01)
  tsconfig.json
  tsconfig.app.json
  tsconfig.node.json
  vite.config.ts                Vitest + Vite + local Monaco worker build (T01, T06)
  eslint.config.js              ESLint checks (T11b)
  .prettierrc.json              Prettier checks (T11b)
  playwright.config.ts          Production build E2E config (T11b)
  index.html                    App entry shell (T10)
  .github/workflows/ci.yml      Optional GitHub CI using Docker/npm (T11b)
  brain/
    PHASE.md                    Current active focus only
    TRACKER.md                  Bounded operational checkpoint (<= 200 lines, <= 400 words)
  docs/                         Single project documentation set
    README.md                   Documentation index and reading order
    ...
  output/
    pdf/
      TxGuard_Studio_Group_Planning_Brief.pdf
  src/
    main.tsx                    React mount (T10)
    app/
      App.tsx                   Workspace layout & frame sync (T10)
      App.test.tsx              Integrated app tests (T10)
    styles/
      globals.css               Tailwind tokens, focus, reduced-motion styles (T10)
    engine/                     100% pure TypeScript DPDA engine (zero UI/DOM/timer imports)
      config.ts                 Finite ID = {a,b,c,d,e} constants (T01)
      types.ts                  Operations, states, stack, rules, trace, results, API signatures (T01)
      tokenizer.ts              Strict §4 line parser (T03)
      diagnostics.ts            Source §6.6 diagnostic messages (T03)
      stack.ts                  Immutable bottom-to-top stack helpers (T04)
      transitions.ts            Partial δ for R1–R14 (T04)
      validator.ts              Full-run DPDA driver & ε exhaustion (T05)
      trace.ts                  Immutable TransitionEvent snapshots (T05)
      index.ts                  Public engine API exports (T05)
    stores/
      types.ts                  Shared SimulationFrame & panel callback contracts (T01)
      simulationStore.ts        Zustand store, 1,000-op cap check, playback timer (T07)
    data/
      examples.ts               Typed readonly example catalogue (T06, no effect/JSON)
    components/
      formatters.ts             Shared state, symbol, compact stack, and target formatters
      editor/
        loadMonaco.ts           Trimmed offline Monaco API and contribution loader
        monaco-subpaths.d.ts    Side-effect subpath type declarations for Monaco contributions
        SequenceEditor.tsx      Monaco editor, physical line markers, accessible summary (T06)
      results/
        ResultPanel.tsx         Accepted/Rejected/Input/Limit/Software error panel (T06)
      trace/
        PlaybackControls.tsx    Step/seek/play/reset Tailwind controls (T07)
        TransitionTrace.tsx     Event rows with input vs ε markers & seek (T08)
      stack/
        StackView.tsx           Bottom-to-top stack + GSAP push/pop w/ cleanup (T08)
      diagram/
        StateDiagram.tsx        Inline <svg> textbook DPDA diagram (T09, no React Flow)
        FormalRules.tsx         Accessible 15-case rule table (T09)
    test/
      setup.ts                  Vitest + DOM test setup & cleanup (T01)
      fixtures/
        golden.ts               G01–G21 independent expected fixtures (T02)
        parser.ts               P01–P08 independent parser fixtures (T02)
  e2e/
    helpers.ts                  Shared Playwright helpers (T11b)
    valid-sequence.spec.ts      G08 / G15 valid browser flow (T11a)
    rejected-sequence.spec.ts   G06 / G12 rejected browser flow (T11a)
    playback.spec.ts            Seek, edit invalidation, 1,000-op boundary (T11b)
    offline-accessibility.spec.ts  Offline Monaco workers, keyboard, reduced motion (T11b)
```

Place unit and component tests adjacent to target files (`.test.ts` / `.test.tsx`). Record any new file added during implementation in this index.

## Shared foundation contracts (T01 · Dev A · Joe The Mark)

### engine/config.ts, engine/types.ts, and stores/types.ts — T01

`config.ts` exports compiled finite constants (`ID = {a,b,c,d,e}`). `types.ts` defines discriminated unions for `Operation`, `State`, `StackSymbol`, `RuleId`, `TransitionEvent`, `ParseOutcome`, and `ValidationResult`, plus signatures for `tokenize`, `stepTransition`, and `formatDiagnostic`. `stores/types.ts` publishes `SimulationFrame` (`frameIndex`, `state`, `stack`, `event`, `isInitial`, `isFinal`), `RunStatus`, and component callback props so `Dev B`, `Dev C`, and `Dev D` can build panels in parallel without waiting for `T05`.

```text
config.ts
  Define the finite identifier tuple ('a'..'e') and set helpers.

engine/types.ts
  Define discriminated unions for operations, states (q₀, qRB(x), qRL(x), qreject), and stack symbols.
  Define accepted (CLOSED | OPEN_SCOPES) and rejected result variants.
  Export signatures for tokenize, stepTransition, and formatDiagnostic.

stores/types.ts
  Define SimulationFrame (frameIndex separate from 1-based event.step).
  Define UI callback and panel prop interfaces.
```

Use source §6.2 field names (`Operation.index` 0-based, `TransitionEvent.step` 1-based, `line` 1-based physical source line). Frame `0` has `event = null`; frame `k > 0` uses `trace[k - 1]`.

## Engine modules (P2)

### tokenizer.ts and diagnostics.ts — T03 (Dev B · Ali The Andrei)

Input is raw editor text. Output is `ParseOutcome` (either readonly `Operation[]` or diagnostic list).

```text
tokenizer.ts
  Split source into physical lines (LF or CRLF; EOF without newline allowed).
  Trim approved leading/trailing spaces and tabs per line; skip blank lines.
  Match exact uppercase command and verify identifier in ID = {a,b,c,d,e}.
  Record raw line, 1-based physical line number, and 0-based operation index.
  Return diagnostics if any line fails; never emit a partial operation list.

diagnostics.ts
  Map every source §6.6 diagnostic code to a short message with line/rule context.
```

### stack.ts and transitions.ts — T04 (Dev C · Renz The Law)

`stack.ts` maintains non-empty immutable `readonly StackSymbol[]` (`Z₀` at index `0`, rightmost symbol is top). `transitions.ts` evaluates `stepTransition` for `R1`–`R14` (15 labeled cases including `R2a`/`R2b`) and returns a distinct disabled value when partial `δ` has no enabled move.

```text
stack.ts
  Initialize [Z₀], read top at last index, return fresh array on push/pop.

transitions.ts
  Inspect current state, stack top, and input (or ε).
  Match R1–R14 (normal states take input only; search states take ε only; R14 preserves stack in qreject on input only).
  Return disabled move or next configuration + rule ID.
```

### validator.ts, trace.ts, and index.ts — T05 (Dev A · Joe The Mark)

`validator.ts` runs typed operations from `q₀` and `[Z₀]`, records every input and forced ε event via `trace.ts`, preserves partial pops on rejection, stops on `qreject`, and exports the public API in `index.ts`.

```text
validator.ts
  Start in q₀ with [Z₀] and empty trace.
  For each operation: apply input move, record event, exhaust forced ε moves using the initiating physical line.
  Stop immediately on qreject (keeping already-popped savepoints removed).
  Return ACCEPTED (CLOSED for [Z₀], OPEN_SCOPES otherwise) or REJECTED with rule, line, and remaining stack.
```

## Controller, data, and UI modules (P3–P4)

### simulationStore.ts and PlaybackControls.tsx — T07 (Dev C · Renz The Law)

`simulationStore.ts` owns source text, run outcome, selected frame, and one playback timer. Before calling `validate()`, check the `1,000`-operation boundary cap (`D08`) and report `APPLICATION LIMIT` (never `REJECTED`). Edit or sample load immediately stops playback and clears stale results. `PlaybackControls.tsx` uses plain accessible HTML buttons styled with Tailwind.

```text
simulationStore.ts
  On edit/load: clear timer, reset stale trace/result, update source.
  On validate: tokenize source; if operation count > 1,000 emit APPLICATION LIMIT; else call validate() and select frame 0.
  On nextStatement: jump to end of current or next triggering physical line group.
  On play: run one interval timer until pause, edit, unmount, or final frame.
```

### examples.ts, SequenceEditor.tsx, and ResultPanel.tsx — T06 (Dev B · Ali The Andrei)

`examples.ts` exports a plain typed `readonly` array of curated accepted, rejected, and nested-boundary examples (no `effect` or `examples.json`). `SequenceEditor.tsx` wraps `Monaco` with locally bundled workers, physical-line markers, and an accessible text summary outside Monaco. `ResultPanel.tsx` displays `ACCEPTED` (closed or open with transaction/savepoint counts), `REJECTED` (rule, line, stack), `INPUT ERROR`, `APPLICATION LIMIT`, and `SOFTWARE ERROR` clearly.

### StackView.tsx and TransitionTrace.tsx — T08 (Dev D · Bea The Goat · Hydrogen)

`StackView.tsx` renders `[Z₀]` at bottom/left and the rightmost symbol marked as top, animating push/pop changes with `GSAP` inside a `gsap.context()` with proper cleanup on rapid seek/unmount and full bypass under `prefers-reduced-motion`. `TransitionTrace.tsx` lists every input and ε event row with keyboard/click seek callbacks and readable text descriptions.

### StateDiagram.tsx and FormalRules.tsx — T09 (Dev D · Bea The Goat · Hydrogen)

`StateDiagram.tsx` renders a crisp inline `<svg>` textbook DPDA diagram (`q₀` double circle, `qRB(x)`/`qRL(x)` parameterized states showing concrete active target `x`, and `R14` trap state in `qreject`; no `React Flow`). `FormalRules.tsx` renders the complete 15-case formal transition table with keyboard/screen-reader accessibility.

### App.tsx, main.tsx, globals.css, index.html — T10 (Dev B · Ali The Andrei)

Connects the editor, examples, result panel, playback controls, stack view, transition trace, SVG diagram, and rule table to one store and one selected `SimulationFrame`.

## Tests, Docker, and tooling files

| File group | Owner | Responsibility |
|---|---|---|
| `Dockerfile`, `docker-compose.yml`, `.dockerignore` | `T01` (Joe) | Single Playwright + Node `22` LTS container (`mcr.microsoft.com/playwright`, isolated `node_modules` volume). |
| `.nvmrc`, `.gitignore`, `package.json`, `package-lock.json`, `tsconfig*.json` | `T01` (Joe) | Node `22` LTS host pin (`engines.node >= 22`), strict TypeScript, ignore `.txguard-setup-done`. |
| `vite.config.ts` | `T01` (Joe), `T06` (Ali) | `T01` configures Vite + Vitest; `T06` configures local Monaco worker bundling. |
| `src/test/setup.ts` | `T01` (Joe) | DOM test matchers and post-test cleanup for all React component tests. |
| `src/test/fixtures/golden.ts`, `parser.ts` | `T02` (Bea) | Independent `G01`–`G21` and `P01`–`P08` reference fixtures. |
| `playwright.config.ts`, `e2e/helpers.ts`, `eslint.config.js`, `.prettierrc.json` | `T11b` (Joe) | Production E2E runner, shared page helpers, lint, and formatting checks. |
| `e2e/playback.spec.ts`, `e2e/offline-accessibility.spec.ts`, `docs/USER_GUIDE.md`, `README.md` | `T11b` (Joe) | Playback/cap/offline Monaco/accessibility E2E specs and user instructions. |
| `e2e/valid-sequence.spec.ts`, `e2e/rejected-sequence.spec.ts`, `docs/PRESENTATION_NOTES.md` | `T11a` (Renz) | `G08`/`G15` and `G06`/`G12` E2E specs plus classroom demo notes. |
| `.github/workflows/ci.yml` | `T11b` (Joe) | Optional GitHub CI running `npm ci`, type check, lint, format check, Vitest, build, and Playwright E2E. |

## Optional Supabase live transaction guard extension (`feature/supabase-demo`, `D14`)

Planned and delivered incrementally across Phases `S01`–`S06` in [SUPABASE_PLAN.md](SUPABASE_PLAN.md). `src/engine/` remains 100% pure TypeScript with zero database or network imports.

| File | Phase | Responsibility |
|---|---|---|
| `.env.example`, `docs/SUPABASE_PLAN.md`, `docs/SUPABASE_GUIDE.md` | `S01` | Server-only environment template (`DATABASE_URL`), 6-phase plan, and Supabase setup guide. |
| `server/types.ts`, `server/ledgerScript.ts`, `server/sqlTranslator.ts` (+ `.test.ts`) | `S02` | Pure allowlisted script parsing, control-flow projection to `src/engine/`, and nested-savepoint SQL translation. |
| `supabase/schema.sql`, `server/dbExecutor.ts` (+ `.test.ts`) | `S03` | `demo_accounts` PostgreSQL schema and single-`PoolClient` transactional executor with guaranteed rollback/release. |
| `server/index.ts` (+ `.test.ts`) | `S04` | Minimal Node `22` `node:http` API server (`/api/ledger/*`) with strict `64 KB` body cap and DPDA `422` guard. |
| `src/data/ledgerExamples.ts`, `src/services/ledgerApi.ts`, `src/stores/ledgerStore.ts`, `src/components/ledger/LiveLedgerPanel.tsx` (+ `.test.ts(x)`) | `S05` | Opt-in Live Ledger UI panel enabled only when `VITE_ENABLE_LIVE_LEDGER=true` (default offline build stays unchanged). |
| `e2e/live-ledger.spec.ts` | `S06` | Offline-safe Playwright E2E spec mocking `/api/ledger/**` via `page.route`. |

# System architecture

Status is APPROVED under `D01`, `D02`, `D05` (dropped Effect), `D08`, `D10`, and `D11` on 25 November 2026; implementation begins with Phase `P1` (`T01`).

## Components and dependency direction

```mermaid
flowchart TD
    Text[Monaco editor text] --> Parse[Pure tokenizer]
    Parse -->|Operations| Cap[1,000-op boundary check]
    Cap -->|Within limit| Engine[Pure DPDA validator]
    Cap -->|Exceeded| Limit[Application limit feedback]
    Parse -->|Diagnostics| Result[Result panel]
    Engine --> Run[Immutable result and transition trace]
    Run --> Store[Zustand controller and selected frame]
    Store --> Views[GSAP Stack, Inline SVG diagram, Trace, Editor highlight]
    Run --> Result
    Samples[Typed examples in examples.ts] --> Text
```

The React app runs in the browser. Vite produces static assets. Each input run is deterministic. `src/engine/` imports only domain types, fixed configuration (`ID = {a,b,c,d,e}`), stack operations, and transition logic. UI, DOM, timers, GSAP, Monaco, and network code stay outside the formal engine.

The tokenizer converts editor text into operations. `simulationStore.ts` enforces the `1,000`-operation boundary cap (`D08`), calls `validate(operations)`, stores the single completed result, and selects `SimulationFrame`. Views read the selected snapshot and invoke store callbacks.

## Public contracts

Use source §6.2 field names: `tokenize(source) -> ParseOutcome`, `validate(operations) -> ValidationResult`, and `stepTransition(config, inputOrEpsilon) -> TransitionStepResult`. Expose these from `src/engine/index.ts`. Export `SimulationFrame` and panel callback interfaces from `src/stores/types.ts` (`T01`).

Operations carry `kind`, required `id` on named operations, 1-based physical `line`, `raw`, and 0-based `index`. Stack symbols and states use discriminated unions. Search states carry the concrete target identifier (`qRB(x)` / `qRL(x)`). Every `TransitionEvent` carries 1-based `step`, `rule`, `input` or `null`, `consumedInput`, triggering physical `line`, and before/after stack snapshots.

`ValidationResult` uses discriminated variants: `ACCEPTED` (`CLOSED` for `[Z₀]` or `OPEN_SCOPES` otherwise, null rejection) and `REJECTED` (rejecting rule, physical line, remaining stack, null closure). Keep parse diagnostics separate in `ParseOutcome`. Copy stack snapshots before later transitions mutate arrays so earlier frames stay immutable across future steps and new runs.

## Run and playback flow

1. Stop active playback when source text changes or an example loads.
2. Clear the previous trace, result, and editor diagnostics.
3. Tokenize the full source (`INPUT ERROR` if any line is malformed).
4. Enforce the `1,000`-operation cap (`APPLICATION LIMIT` if `operations.length > 1000`; keeps pushed stack frames `<= 1,000` and total symbols `<= 1,001`).
5. Validate all operations and exhaust every forced ε search before the next input.
6. Store the completed result once and select Frame `0`.
7. Render every run view from the same selected `SimulationFrame`.

Frame `0` contains `q₀` and `[Z₀]` (`event = null`). Frame `k` (`k > 0`) renders `trace[k - 1]` after-state and after-stack. An `N`-event run has `N + 1` frames. The overall verdict can be `REJECTED` while the selected frame is an earlier normal state; label both distinctly.

`nextStatement` groups events by triggering physical `line`. From Frame `0` it selects the end of the first statement; inside a statement it selects the end of that statement; at statement end it selects the end of the next statement; at the final frame it stops. One playback interval timer advances frames and is disposed on pause, edit, load, unmount, or completion.

## Formal behavior and failures

`BEGIN` pushes `B`. `SAVE` requires an active scope (`R2b` rejects on `Z₀`). `COMMIT` requires a top `B`. `ROLLBACK(x)` retains the nearest `S(x)`. `RELEASE(x)` removes the nearest `S(x)`. Both ε searches stop at `B` or `Z₀`. Normal validation ends at the first rejection, preserving partial pops. `R14` remains directly testable in `qreject` on real input (no ε move).

`INPUT ERROR`, `APPLICATION LIMIT`, and `SOFTWARE ERROR` stay strictly distinct from formal DPDA `REJECTED` verdicts. Treat user input as plain text; never execute it or inject unsanitized HTML.

## Technology choices

| Choice | Purpose | Cost or constraint |
|---|---|---|
| React + Vite + strict TypeScript | Static offline classroom workspace & exact domain types | Verify strict TS across engine and UI (`T01`). |
| Monaco (`SequenceEditor.tsx`) | Line-numbered editor and inline diagnostics | Bundle workers locally in Vite (`T06`) and keep an accessible summary outside Monaco. |
| Inline `<svg>` (`StateDiagram.tsx`) | Textbook DPDA diagram (`q₀` double circle, active rule/target, `R14`) | Fixed layout avoids `React Flow` sizing overhead while keeping exact labels. |
| Zustand (`simulationStore.ts`) | Single authoritative trace & `SimulationFrame` controller | Keep timers outside immutable engine trace data (`T07`). |
| Plain HTML + Tailwind | Accessible controls, buttons, and layout | Drop `shadcn/ui` wrapper boilerplate (`D02`). |
| GSAP (`StackView.tsx`) | Push/pop stack frame transitions | Clean up with `gsap.context()` on rapid seek/unmount and bypass under `prefers-reduced-motion` (`T08`). |
| Typed `src/data/examples.ts` | Curated sample catalogue (`D05`) | Plain `readonly` TypeScript constants; zero `effect` dependency. |
| Vitest + Testing Library + Playwright (Docker) | Engine, component, and offline browser verification | Unified in one Playwright + Node `22` LTS Docker image (`T01`, `T11`). |

## Performance and reproducibility

Full-stack snapshots use `O(T × D)` time and memory for `T` transitions and stack depth `D`. Because every rule in `R1`–`R14` pushes at most one symbol, checking `operations.length <= 1000` at the boundary guarantees `<= 1,000` pushed frames (`<= 1,001` stack symbols including `Z₀`). This preserves a 100% pure DPDA engine while protecting browser memory. Verify smooth 100-statement navigation in `T10`.

Use the shared Docker Playwright + Node `22` LTS container (`docker compose run --rm app ...`) as the primary team environment (`D11`), with host `npm` (`package-lock.json`, `Node >= 22`) as an offline classroom fallback. Bundle Monaco workers and all CSS/assets locally with zero runtime CDN calls.

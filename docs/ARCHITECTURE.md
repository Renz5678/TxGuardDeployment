# Proposed system architecture

Status is PLANNED. D01, D02, and D05 approve the stack direction. D10 gates the detailed module contracts.

## Components and dependency direction

```mermaid
flowchart TD
    Text[Editor text] --> Parse[Pure tokenizer]
    Parse -->|Operations| Engine[Pure DPDA validator]
    Parse -->|Diagnostics| Result[Result panel]
    Engine --> Run[Immutable result and transition trace]
    Run --> Store[Zustand controller and selected frame]
    Store --> Views[Stack, state diagram, trace, editor highlight]
    Run --> Result
    JSON[Bundled examples JSON] --> Decode[Effect Schema boundary]
    Decode --> Text
```

The React app runs in the browser. Vite produces static assets. Each input run is deterministic. The engine imports domain types, fixed configuration, stack operations, and transition logic. UI, DOM, timers, networking, and Effect remain outside the formal engine.

The tokenizer converts text into operations. The validator accepts typed operations. The controller calls these public entry points. Views receive the selected snapshot and callbacks. Only the controller changes playback position. A separate result summary describes the completed run.

## Public contracts

Use source §6.2 as the field reference. The proposed API is `tokenize(source) -> ParseOutcome` and `validate(operations) -> ValidationResult`. Expose these through the engine index. A one-transition function supports rule tests, including direct R14 tests. Its result includes the rule, next state, stack, and whether input was consumed. A disabled transition is distinct from a rejecting transition because δ is partial.

Operations carry `kind`, the required identifier for named operations, `line`, `raw`, and `index`. Stack symbols and states use discriminated unions. Search states carry the target identifier. Every trace event carries its rule, step, input or null, consumed-input flag, triggering line, and before/after snapshots.

Refine the illustrative ValidationResult into accepted and rejected variants when contracts are approved. Accepted results require closure and a null rejection. Rejected results require the rejecting rule/line and a null closure. Preserve the source field names. Keep parse diagnostics outside this type. This prevents combinations that contradict the verdict.

Use readonly domain records and stack arrays. Copy snapshot arrays before later transitions can change them. A shared immutable symbol can be reused. A snapshot must remain identical after the next event or a new run. Tests verify this property.

## Run and playback flow

1. Stop active playback when the source changes.
2. Clear the previous trace, result, and editor diagnostics.
3. Check approved application limits, then tokenize the full source.
4. Show input diagnostics if parsing fails.
5. Validate all operations and exhaust each forced ε search before the next input.
6. Store the completed result once. Select frame 0.
7. Render every run view from the same selected frame.

Frame 0 contains q₀ and [Z₀]. Frame k for k greater than zero renders event k−1 after-state and after-stack. An N-event run has N+1 frames. The overall verdict can be rejected while the selected frame is an earlier normal state. Label both concepts explicitly.

Next statement groups events by triggering physical line. From frame 0 it selects the end of the first statement. From inside a statement it selects the end of that statement. From the last event of a statement it selects the end of the next statement. At the final frame it stops. Previous and Reset select recorded frames. A single playback timer advances the selected frame and is disposed on pause, edit, unmount, or completion.

## Formal behavior and failures

BEGIN pushes B. SAVE requires an open scope. COMMIT requires a top B. Rollback retains its target. Release removes its target. Both searches stop at B or Z₀ and resolve the nearest matching name. Source §3.2 remains the exact transition reference.

Normal validation stops at the first rejection. Already-popped savepoints stay removed. R14 remains implemented and directly testable as an input-consuming absorbing transition. The diagram includes it. The normal trace ends before later trap consumption.

Malformed input produces INPUT ERROR. A defensive cap produces APPLICATION LIMIT. An internal invariant failure or invalid bundled catalogue produces SOFTWARE ERROR. The UI must not convert these conditions into a formal REJECTED verdict. Render input as text and keep runtime diagnostics out of the editor language.

## Technology trade-offs

| Choice | Purpose | Cost or constraint |
|---|---|---|
| React, Vite, strict TypeScript | One static workspace and explicit domain contracts | Version compatibility and a locked runtime must be checked at setup. |
| Monaco | Source lines and editor diagnostics | Bundle editor workers locally and provide readable diagnostic text. |
| React Flow | State diagram and rule highlighting | Keep edges readable. Provide a complete accessible rule table. |
| Zustand | One selected frame and run controller | Store authoritative run data once. Derive per-panel views. |
| Effect Schema | Decode external example JSON once | Derive catalogue types from schema. Avoid a second parser for commands. |
| Tailwind and shadcn/ui | Responsive layout and accessible controls | Add only used primitives. Check keyboard behavior in the real page. |
| Motion | Snapshot-driven push/pop transitions | Respect reduced motion. Preserve text explanations. |
| Vitest, Testing Library, Playwright | Engine, component, and real-browser evidence | Keep tests at stable behavior boundaries. |

Bundled example data is the proposed external-data boundary for Effect under D10. Define only the catalogue shape needed by the UI. Domain rules continue through the tokenizer and validator. Typed constants are an alternative catalogue format. The user approved the boundary-only policy. The specific JSON/decoder contract still requires plan approval. A broader Effect runtime would add concepts without improving these synchronous rule checks.

## Performance and reproducibility

Full-stack snapshots can require O(T × D) time and memory for T transitions and depth D. Keep the first implementation simple and measure it. Every search either removes a savepoint or exits to q₀/qreject, which gives a finite termination argument for finite input. Repeated successful rollbacks can include non-popping ε moves.

Use one package manager and lockfile after D11. Bundle Monaco workers and all runtime assets locally. Avoid runtime font/CDN requirements. Verify the built static site from a local server with external requests blocked. Hosting configuration depends on a separately approved target.

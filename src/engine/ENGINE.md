# `src/engine/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T01` (`config.ts`, `types.ts`), `T03` (`tokenizer.ts`, `diagnostics.ts`), `T04` (`stack.ts`, `transitions.ts`), and `T05` (`validator.ts`, `trace.ts`, `index.ts`). See [PLAN.md](../../docs/PLAN.md).

## Purpose

This folder holds the pure, synchronous, deterministic DPDA engine implementing rules `R1` to `R14` (15 labeled cases including `R2a` and `R2b`), the whole-source tokenizer, immutable stack operations, trace recording, and the diagnostic catalogue.
It contains zero React, DOM, Zustand, Effect, timer, or network code.
All formal verdicts, stack mutations, and transition events are computed here under [TxGuard_Studio_Source_of_Truth_Audited.md](../../TxGuard_Studio_Source_of_Truth_Audited.md) §3 and §6.
AI agents strictly ignore `ENGINE.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `ENGINE.md` | EXISTING | Planning | Human-only folder guide. Explains the engine folder, module ownership, pure boundary rules, and transition flow. |
| `config.ts` | PLANNED | T01 | Defines the approved finite savepoint identifier set (gated on `D06`). |
| `types.ts` | PLANNED | T01 | Defines discriminated unions for operations, states, stack symbols, transitions, `ParseOutcome`, `ValidationResult`, and `TransitionEvent`. |
| `tokenizer.ts` | PLANNED | T03 | Converts whole editor source into typed operations or `ParseOutcome` diagnostics (gated on `D06` and `D07`). |
| `tokenizer.test.ts` | PLANNED | T03 | Verifies `P01` to `P08` parser fixtures, line numbers, whitespace boundaries, and malformed suffix behavior. |
| `diagnostics.ts` | PLANNED | T03 | Maps diagnostic codes from source §6.6 to clear messages for parser and validator callers. |
| `diagnostics.test.ts` | PLANNED | T03 | Verifies every diagnostic code message and required identifier context. |
| `stack.ts` | PLANNED | T04 | Provides immutable bottom-to-top stack initialization, top lookup, push, and pop helpers keeping `Z₀` at index 0. |
| `stack.test.ts` | PLANNED | T04 | Verifies stack order, immutability, and `Z₀` bottom-marker invariants. |
| `transitions.ts` | PLANNED | T04 | Implements the partial one-step transition function covering `R1` to `R14` and disabled moves. |
| `transitions.test.ts` | PLANNED | T04 | Directly tests every rule case including `R14` and checks finite state, top, and input determinism. |
| `validator.ts` | PLANNED | T05 | Drives typed operations through input moves and forced `ε` searches to produce a `ValidationResult`. |
| `validator.test.ts` | PLANNED | T05 | Verifies golden fixtures `G01` to `G21`, critical traces, partial pops, and snapshot immutability. |
| `trace.ts` | PLANNED | T05 | Constructs immutable `TransitionEvent` records with one-based steps and initiating physical lines. |
| `trace.test.ts` | PLANNED | T05 | Verifies step numbering, `input` vs `null` on `ε` moves, and snapshot stability across runs. |
| `index.ts` | PLANNED | T05 | Exports the public `tokenize`, `validate`, one-step transition helper, and domain types. |

## Connections to outside folders

- **Receives input from:** Callers in [stores/](../stores/STORES.md) pass raw source text to `tokenize` and typed operations to `validate`; rule requirements come from [REQUIREMENTS.md](../../docs/REQUIREMENTS.md) and [TxGuard_Studio_Source_of_Truth_Audited.md](../../TxGuard_Studio_Source_of_Truth_Audited.md).
- **Sends output or calls into:** Exports `ParseOutcome`, `ValidationResult`, `TransitionEvent`, and readonly types through `index.ts` to [stores/](../stores/STORES.md), [components/](../components/COMPONENTS.md), [data/](../data/DATA.md) tests, and [fixtures/](../test/fixtures/FIXTURES.md). Makes zero imports from any outside folder.
- **Boundary rules:** Keep `src/engine/` strictly pure and synchronous. Never pop `Z₀`, never cross `B` during `ε` search, retain partial pops on rejection, and treat rejection in `qreject` as terminal during normal validation. External modules import only from `index.ts`.

## Workflow pseudocode (ASD-STE100)

```text
Receive raw source text in tokenize from tokenizer.ts.
Validate line grammar and identifier membership against config.ts.
Return diagnostics from diagnostics.ts if any line fails, or return typed operations.
Start validate in validator.ts at state q₀ with stack [Z₀] from stack.ts.
Apply one input transition from transitions.ts for each operation.
Exhaust every forced ε transition before consuming the next operation.
Record each before and after configuration as a TransitionEvent via trace.ts.
Stop immediately if a move enters qreject and return the complete ValidationResult through index.ts.
```

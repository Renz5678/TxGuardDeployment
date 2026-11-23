# `src/data/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T06` (sample identifiers gated on `D06`; see [PLAN.md](../../docs/PLAN.md) and [DECISIONS.md](../../docs/DECISIONS.md)).

## Purpose

This folder holds the curated transaction-sequence catalogue in JSON and the Effect Schema decoder that validates external data once at startup.
It provides accepted, rejected, and nested-boundary teaching samples without embedding authoritative validation outcomes inside JSON.
It does not implement command parsing or formal rules, which live in [engine/](../engine/ENGINE.md).
AI agents strictly ignore `DATA.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `DATA.md` | EXISTING | Planning | Human-only folder guide. Explains the `src/data/` boundary, Effect Schema usage, and catalogue tests. |
| `examples.json` | PLANNED | T06 | Stores curated sample IDs, titles, source sequences, and teaching categories. |
| `examples.ts` | PLANNED | T06 | Defines the Effect Schema for the catalogue and decodes `examples.json` once as external data. |
| `examples.test.ts` | PLANNED | T06 | Verifies valid decoding, software error reporting on bad data, and real-engine behavior against fixtures. |

## Connections to outside folders

- **Receives input from:** Reads bundled `examples.json` through Effect Schema under decision `D05` in [DECISIONS.md](../../docs/DECISIONS.md); test suite imports [engine/](../engine/ENGINE.md) and compares outcomes against [fixtures/](../test/fixtures/FIXTURES.md).
- **Sends output or calls into:** Supplies the decoded readonly example catalogue to [app/](../app/APP.md) and [editor/](../components/editor/EDITOR.md).
- **Boundary rules:** Keep Effect Schema confined to this external-data boundary inside `src/data/`. Treat a schema decode failure as a `SOFTWARE ERROR`, never as a formal DPDA `REJECTED` verdict. Follow the installed `node_modules/effect/AGENTS.md` guide before coding `examples.ts`.

## Workflow pseudocode (ASD-STE100)

```text
Define the example item schema with Effect Schema in examples.ts.
Decode the bundled examples.json file once at boundary initialization.
Return the typed readonly catalogue on valid input.
Return a distinct software configuration error if decoding fails.
Run every bundled sample through tokenize and validate in tests to verify its description.
```

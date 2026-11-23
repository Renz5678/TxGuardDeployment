# `src/test/fixtures/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T02` (depends on `T01` contracts and `D06` to `D07`; see [PLAN.md](../../../docs/PLAN.md) and [DECISIONS.md](../../../docs/DECISIONS.md)).

## Purpose

This folder holds hand-transcribed, engine-independent reference cases copied from [TxGuard_Studio_Source_of_Truth_Audited.md](../../../TxGuard_Studio_Source_of_Truth_Audited.md) §10.2.
It defines the canonical transaction expectations (`G01` to `G21`) and parser expectations (`P01` to `P08`, with `P08` split into two lowercase cases).
It does not generate expectations by running [engine/](../../engine/ENGINE.md).
AI agents strictly ignore `FIXTURES.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `FIXTURES.md` | EXISTING | Planning | Human-only folder guide. Explains the reference fixture corpus, independence rule, and mapping rules. |
| `golden.ts` | PLANNED | T02 | Transcribes `G01` to `G21` inputs, verdicts, final stacks, and critical full traces. |
| `parser.ts` | PLANNED | T02 | Transcribes `P01` to `P08` parser cases, preserving two separate `P08` inputs across 8 groups. |

## Connections to outside folders

- **Receives input from:** Hand-transcribed from [TxGuard_Studio_Source_of_Truth_Audited.md](../../../TxGuard_Studio_Source_of_Truth_Audited.md) §10.2 and §3.2; checked against parameter approvals in [DECISIONS.md](../../../docs/DECISIONS.md) (`D06`, `D07`); imports readonly domain types from [engine/](../../engine/ENGINE.md).
- **Sends output or calls into:** Imported as acceptance input by tests in [engine/](../../engine/ENGINE.md), [data/](../../data/DATA.md), [stores/](../../stores/STORES.md), [components/](../../components/COMPONENTS.md), and [app/](../../app/APP.md), and mirrored in [e2e/](../../../e2e/E2E.md) release flows.
- **Boundary rules:** Keep expected values completely independent of validator output. Never alter an expectation to match a failing implementation. If `D06` or `D07` modifies corpus assumptions, preserve original cases and record approved mappings under [VERIFICATION.md](../../../docs/VERIFICATION.md).

## Workflow pseudocode (ASD-STE100)

```text
Transcribe golden cases G01 through G21 directly from the audited source document.
Transcribe parser cases P01 through P08 with P08 split into begin and SAVE(A).
Type each fixture record using readonly contracts from src/engine/.
Have a second reader verify every expected rule, verdict, and bottom-to-top stack.
Expose the verified corpus to engine, data, component, and integration tests.
```

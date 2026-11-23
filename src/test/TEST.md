# `src/test/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T01` (`setup.ts`) and `T02` (`fixtures/`; see [PLAN.md](../../docs/PLAN.md)).

## Purpose

This folder holds shared Vitest environment setup and independent formal reference fixtures.
Module unit tests and component tests live beside their source files inside `src/`, not inside `src/test/`.
Browser end-to-end tests live in [e2e/](../../e2e/E2E.md), not here.
AI agents strictly ignore `TEST.md` unless the user explicitly instructs them to read or update it.

## Subfolders

| Subfolder | Guide | Owner tasks | Role |
|---|---|---|---|
| `fixtures/` | [fixtures/FIXTURES.md](fixtures/FIXTURES.md) | T02 | Holds independent `G01` to `G21` golden cases and `P01` to `P08` parser cases. |

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `TEST.md` | EXISTING | Planning | Human-only folder guide. Explains shared test setup ownership and anti-mock boundaries. |
| `setup.ts` | PLANNED | T01 | Registers Vitest DOM matchers and cleans up rendered trees and timers after each test. |

## Connections to outside folders

- **Receives input from:** Loaded by root `vite.config.ts` (planned under `T01`); follows testing rules in [VERIFICATION.md](../../docs/VERIFICATION.md).
- **Sends output or calls into:** Supplies clean DOM setup and shared reference corpora from [fixtures/](fixtures/FIXTURES.md) to tests inside [engine/](../engine/ENGINE.md), [stores/](../stores/STORES.md), [data/](../data/DATA.md), [components/](../components/COMPONENTS.md), and [app/](../app/APP.md).
- **Boundary rules:** Never mock [engine/](../engine/ENGINE.md) inside shared setup. Keep real `tokenize` and `validate` execution intact across unit, store, and component suites.

## Workflow pseudocode (ASD-STE100)

```text
Configure DOM test matchers once in setup.ts before Vitest suites run.
Clean up mounted Testing Library trees and fake timers after each test case.
Supply hand-verified reference inputs and expectations from fixtures/.
Keep all unit and component test specs beside their target source modules.
```

# `src/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T01` to `T10` (see [PLAN.md](../docs/PLAN.md)).

## Purpose

This folder holds all frontend source code, the pure TypeScript DPDA engine, the Zustand simulation store, curated example data, React UI components, global styles, and Vitest test helpers.
It does not hold Playwright browser tests, which live in [e2e/](../e2e/E2E.md), or central planning documents, which live in [docs/](../docs/DOCS.md).
Every code and test file inside `src/` remains `PLANNED` until P1 implementation authorization and required decisions in [DECISIONS.md](../docs/DECISIONS.md) pass.
AI agents strictly ignore `SRC.md` unless the user explicitly instructs them to read or update it.

## Subfolders

| Subfolder | Guide | Owner tasks | Role |
|---|---|---|---|
| `app/` | [app/APP.md](app/APP.md) | T01, T10 | Holds the top-level Studio shell and workspace integration tests. |
| `styles/` | [styles/STYLES.md](styles/STYLES.md) | T01, T10 | Holds global CSS, Tailwind setup, focus rings, contrast, and reduced-motion rules. |
| `engine/` | [engine/ENGINE.md](engine/ENGINE.md) | T01, T03, T04, T05 | Holds the pure DPDA tokenizer, stack, transitions, validator, trace, and diagnostics. |
| `stores/` | [stores/STORES.md](stores/STORES.md) | T07 | Holds the single Zustand controller for runs, selected frame, and playback timer. |
| `data/` | [data/DATA.md](data/DATA.md) | T06 | Holds bundled example JSON and the Effect Schema boundary decoder. |
| `components/` | [components/COMPONENTS.md](components/COMPONENTS.md) | T06 to T10 | Holds all feature UI panels and used shadcn/ui primitives. |
| `test/` | [test/TEST.md](test/TEST.md) | T01, T02 | Holds shared Vitest setup and independent golden and parser fixtures. |

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `SRC.md` | EXISTING | Planning | Human-only folder guide. Explains the `src/` layout, module boundaries, dependency direction, and startup entry. |
| `main.tsx` | PLANNED | T01 | Mounts the React root using `app/App.tsx` and imports `styles/globals.css`. |

## Connections to outside folders

- **Receives input from:** Loaded by root `index.html` and `vite.config.ts` (planned under `T01`) and governed by contracts in [ARCHITECTURE.md](../docs/ARCHITECTURE.md) and [MODULES.md](../docs/MODULES.md).
- **Sends output or calls into:** Compiles to the static production bundle tested by [e2e/](../e2e/E2E.md).
- **Boundary rules:** Dependency direction flows strictly inward toward [engine/](engine/ENGINE.md). Keep React, DOM, Zustand, Effect, timers, and network calls outside [engine/](engine/ENGINE.md). Bundle all runtime assets locally with no external CDN requests.

## Workflow pseudocode (ASD-STE100)

```text
Load src/main.tsx from the root index.html entry point.
Import src/styles/globals.css and mount src/app/App.tsx.
Decode bundled examples once through src/data/ using Effect Schema.
Send edit, load, validate, and navigation actions to src/stores/.
Tokenize and validate commands inside src/engine/ without UI dependencies.
Render the single selected frame across all panels in src/components/.
```

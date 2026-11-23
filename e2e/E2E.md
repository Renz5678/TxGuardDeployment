# `e2e/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T11` (base `playwright.config.ts` in `T01`, extended and executed in `T11`; see [PLAN.md](../docs/PLAN.md)).

## Purpose

This folder holds Playwright browser end-to-end tests for the built static production site.
These tests prove valid runs, rejected partial-pop runs, `ε` playback, edit invalidation, offline asset loading, narrow viewports, and keyboard accessibility in a real browser.
It does not mock [src/engine/](../src/engine/ENGINE.md) or replace Vitest unit tests inside [src/](../src/SRC.md).
AI agents strictly ignore `E2E.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `E2E.md` | EXISTING | Planning | Human-only folder guide. Explains the end-to-end test folder, spec ownership, and offline production check rule. |
| `valid-sequence.spec.ts` | PLANNED | T11 | Loads `G08`, validates, steps through transitions, and verifies synchronized closed outcome views. |
| `rejected-sequence.spec.ts` | PLANNED | T11 | Runs `G06` and `G12` to verify rejecting line, rule ID, and retained partial-pop stack. |
| `playback.spec.ts` | PLANNED | T11 | Tests seeking inside `ε` frames, next-statement steps, and stale result clearing during edit. |
| `offline-accessibility.spec.ts` | PLANNED | T11 | Serves the production build with external requests blocked and checks keyboard, motion, and viewport rules. |

## Connections to outside folders

- **Receives input from:** Driven by root `playwright.config.ts` against the static build of [src/](../src/SRC.md) using test scenarios from [VERIFICATION.md](../docs/VERIFICATION.md), [fixtures/](../src/test/fixtures/FIXTURES.md), and [TxGuard_Studio_Source_of_Truth_Audited.md](../TxGuard_Studio_Source_of_Truth_Audited.md).
- **Sends output or calls into:** Test outcomes and browser logs feed `M2` release verification records in [VERIFICATION.md](../docs/VERIFICATION.md).
- **Boundary rules:** Run Playwright specs against the built production static site on localhost, never against mocked engine state. Block external network requests in `offline-accessibility.spec.ts` to verify local Monaco workers, styles, and fonts. Record manual accessibility audits separately.

## Workflow pseudocode (ASD-STE100)

```text
Build the static production site from src/ before starting release browser checks.
Serve the built directory locally through playwright.config.ts.
Run valid-sequence.spec.ts and rejected-sequence.spec.ts against golden flows.
Run playback.spec.ts to verify ε frame seeks and edit invalidation during play.
Block all external network calls in offline-accessibility.spec.ts and verify keyboard use.
Record commands, browser details, and pass evidence in docs/VERIFICATION.md.
```

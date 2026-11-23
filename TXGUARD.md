# `.` (TxGuard Studio root)

Status: `ACTIVE (P0 planning and folder scaffold; no application code implemented yet)`
Owner tasks: `T01` (root configuration and shell), `T11` (release verification extension), and `Lead or Vice Orchestrator` (governance). See [PLAN.md](docs/PLAN.md).

## Purpose

This root folder holds the TxGuard Studio workspace, agent rules, audited formal specification, operational checkpoints, planning documents, and scaffolded source and test folders.
Application source belongs inside [src/](src/SRC.md), browser tests belong inside [e2e/](e2e/E2E.md), and build output belongs in generated folders excluded from manual editing.
Root configuration files stay absent until P1 implementation and setup choices under [DECISIONS.md](docs/DECISIONS.md) (`D11`) receive explicit user approval.
AI agents strictly ignore `TXGUARD.md` unless the user explicitly instructs them to read or update it.

## Subfolders

| Subfolder | Guide | Owner tasks | Role |
|---|---|---|---|
| `brain/` | [brain/BRAIN.md](brain/BRAIN.md) | Lead or Vice Orchestrator | Holds the live checkpoint and current phase exit checklist. |
| `docs/` | [docs/DOCS.md](docs/DOCS.md) | Planning and T11 | Holds the durable architecture, requirements, decisions, module contracts, and test plan. |
| `output/` | [output/OUTPUT.md](output/OUTPUT.md) | Planning and Lead | Holds non-authoritative group discussion and presentation briefs. |
| `src/` | [src/SRC.md](src/SRC.md) | T01 to T10 | Holds the pure TypeScript DPDA engine, React workspace, styles, data, and unit tests. |
| `e2e/` | [e2e/E2E.md](e2e/E2E.md) | T11 | Holds Playwright browser tests that run against the static production build. |

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `TXGUARD.md` | EXISTING | Planning | Human-only folder guide. Explains the workspace root, its subfolders, its planned config files, and its navigation flow. |
| `README.md` | PLANNED | T01, T11 | Provides repository installation, build, and classroom demo instructions once authorized. |
| `AGENTS.md` | EXISTING | Lead | Defines startup rules, authorization limits, workhorse rules, and the strict folder-documentation rule. |
| `TxGuard_Studio_Source_of_Truth_Audited.md` | EXISTING | Source baseline | Defines the immutable formal DPDA septuple, rules `R1` to `R14`, grammar, and test fixtures. |
| `index.html` | PLANNED | T01 | Supplies the document language, title, viewport, and root mount element for Vite. |
| `package.json` | PLANNED | T01 | Declares approved dependencies and the required build, lint, format, and test scripts. |
| `package-lock.json` | PLANNED | T01 | Pins exact resolved package versions once `npm` is approved under `D11`. |
| `.nvmrc` | PLANNED | T01 | Pins the supported Node major version approved under `D11`. |
| `.gitignore` | PLANNED | T01 | Excludes dependencies, build artifacts, test reports, and local coverage folders. |
| `tsconfig.json` | PLANNED | T01 | References the strict application and tooling TypeScript configurations. |
| `tsconfig.app.json` | PLANNED | T01 | Enforces strict TypeScript settings on application code inside `src/`. |
| `tsconfig.node.json` | PLANNED | T01 | Configures TypeScript for Vite and Node build tooling scripts. |
| `vite.config.ts` | PLANNED | T01 | Configures static Vite bundling, local Monaco worker bundling, and Vitest test execution. |
| `eslint.config.js` | PLANNED | T01 | Runs strict lint checks across TypeScript and React files without silent rewrites. |
| `.prettierrc.json` | PLANNED | T01 | Enforces consistent formatting verified by the `format:check` script. |
| `playwright.config.ts` | PLANNED | T01, T11 | Starts a local static server and runs [e2e/](e2e/E2E.md) browser flows against the build. |
| `.github/workflows/ci.yml` | PLANNED | T01, T11 | Runs install, checks, and browser tests on PRs only after a Git host is approved. |

## Connections to outside folders

- **Receives input from:** [TxGuard_Studio_Source_of_Truth_Audited.md](TxGuard_Studio_Source_of_Truth_Audited.md) and [AGENTS.md](AGENTS.md) govern all planning and engineering rules in [docs/](docs/DOCS.md) and [brain/](brain/BRAIN.md).
- **Sends output or calls into:** Root configuration planned under `T01` mounts [src/](src/SRC.md) through `index.html` and drives [e2e/](e2e/E2E.md) through `playwright.config.ts`.
- **Boundary rules:** Do not create application code, package manifests, or `.github/` workflows before explicit P1 and host approvals in [DECISIONS.md](docs/DECISIONS.md). Do not edit `TxGuard_Studio_Source_of_Truth_Audited.md`.

## Workflow pseudocode (ASD-STE100)

```text
Read AGENTS.md first.
Read the live checkpoint in brain/TRACKER.md and brain/PHASE.md.
Open docs/PLAN.md to select an authorized task.
Human readers open uppercase folder guides such as TXGUARD.md or src/SRC.md for orientation.
AI agents strictly ignore uppercase folder guides unless the user explicitly instructs otherwise.
Keep root config files uncreated until P1 authorization and D11 approval exist.
When P1 starts, build src/ from root Vite configuration and verify it with e2e/.
```

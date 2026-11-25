# Operational checkpoint

Updated on 25 November 2026.

## Current state

- Phase P1 (`T01` scaffold and shared engine contracts) is active and authorized.
- Phase P0 exited on 25 November 2026 on `dev` (`D06`, `D07`, `D10` approved; `D08` measure-first policy approved; `D09` audited v1.0.1 direction kept with academic-conformance blocker retained; `D11` `npm`, Node `26`, and local static demo approved).
- No application source files or installed dependencies exist yet.

## Next authorized action

Dev A creates a task branch from `origin/dev` (for example, `feat/t01-scaffold`), verifies the four required skills and Node `26` tool compatibility, executes `T01`, and opens a PR to `dev` for teammate review.

## Open follow-ups and risks

- `D11`: confirm person-to-letter mapping (`Castillo`, `Carag`, `Garcia`, `Tanting` -> `Dev A`–`Dev D`) and verify Vite, Vitest, and Playwright compatibility on Node `26` (verified locally: `v26.0.0`, `npm 11.12.1`).
- `D08`: measure 100-statement navigation before locking the final numeric cap (provisional baseline: `1,000` statements and `1,000` stack entries).
- `D09`: confirm 17-page proposal PDF differences with the instructor before claiming academic conformance.
- Workhorse model availability and four-skill activation require verification at `T01` dispatch.

## References

- Standalone 4-dev task delegation and dependencies are in [FOR-DEVS.md](../FOR-DEVS.md).
- Durable roadmap and task tracker is [PLAN.md](../docs/PLAN.md).
- Module contracts and layout are in [MODULES.md](../docs/MODULES.md).
- Decisions and evidence are in [DECISIONS.md](../docs/DECISIONS.md) and [VERIFICATION.md](../docs/VERIFICATION.md).
- Strict folder-guide ignore and cross-dev warning rules are in [AGENTS.md](../AGENTS.md).

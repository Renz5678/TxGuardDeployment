# Operational checkpoint

Updated on 25 November 2026.

## Current state

- Phase `P1` (`T01` scaffold, Docker setup, and shared contracts) is active and authorized.
- Balanced `D01`–`D13` decisions are locked on `dev`: keep audited v1.0.1 (`ID = {a,b,c,d,e}`, source §4), keep `Monaco`, `Playwright` (in Node `22` LTS Docker + host `npm >= 22` fallback), `GSAP`, inline `<svg>` diagram, plain Tailwind controls, and typed `src/data/examples.ts`; lock `1,000`-op cap (`APPLICATION LIMIT`); drop `effect`, `React Flow`, `Motion`, `shadcn/ui`, `Astra` dual audits, and all 21 uppercase folder guides.
- Named 4-dev split with per-task dependency gates is active: `Dev A` Joe (`T01`->`T05`->`T11b`, Neon), `Dev B` Ali (`T03`->`T06`->`T10`, Neon), `Dev C` Renz (`T04`->`T07`->`T11a`, Neon), `Dev D` Bea (`T02`->`T08`->`T09`, **Hydrogen only**).
- `setup for dev A/B/C/D` runs safe Docker + Git bootstrap once via `.txguard-setup-done`.
- No application source files or `node_modules` exist yet.

## Next authorized action

Dev A (Joe) creates `jm-v1-T01` from `origin/dev` (one `<dev>-v1-<TaskID>` branch per task; no direct commits to `dev`/`main`, no multi-task branches), executes `T01` (Docker, toolchain, engine/store contracts, `test/setup.ts`), and merges a teammate-reviewed PR to `dev` to unblock `T02`–`T05`, `T07`, and `T08`–`T09`.

## Open follow-up

- `D09`: confirm 17-page proposal PDF differences (`SAVE(a)` on `Z₀`, Python, streaming) with the instructor before claiming academic conformance.

## References

- [FOR-DEVS.md](../FOR-DEVS.md), [PLAN.md](../docs/PLAN.md), [MODULES.md](../docs/MODULES.md), [DECISIONS.md](../docs/DECISIONS.md), [VERIFICATION.md](../docs/VERIFICATION.md), [GLOSSARY.md](../docs/GLOSSARY.md), and [AGENTS.md](../AGENTS.md).

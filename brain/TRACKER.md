# Operational checkpoint

Updated on 5 December 2026.

## Current state

- `T01`–`T09` are merged into `origin/dev` (`d2562a1`).
- `M1` engine audit passed (`100%` rules `R1`–`R14`, `99.13%` engine branch coverage, `G01`–`G21`, `P01`–`P08`).
- Phase `P4` (`T10` workspace integration on `ali-v1-T10`, PR #15) is active with audit fixes applied.
- Named 4-dev split remains active: `Dev A` Joe (`T01`->`T05`->`T11b`, Neon), `Dev B` Ali (`T03`->`T06`->`T10`, Neon), `Dev C` Renz (`T04`->`T07`->`T11a`, Neon), `Dev D` Bea (`T02`->`T08`->`T09`, **Hydrogen only**).

## Next authorized action

Approve and merge `T10` (PR #15, confirming teammate sign-off for cross-panel fixes) into `dev`, then execute `T11b` (`Dev A` Joe) and `T11a` (`Dev C` Renz) before the `M2` release audit and PR to `main`.

## Open follow-up

- `D09`: confirm 17-page proposal PDF differences (`SAVE(a)` on `Z₀`, Python, streaming) with the instructor before claiming academic conformance.

## References

- [FOR-DEVS.md](../FOR-DEVS.md), [PLAN.md](../docs/PLAN.md), [MODULES.md](../docs/MODULES.md), [DECISIONS.md](../docs/DECISIONS.md), [VERIFICATION.md](../docs/VERIFICATION.md), [GLOSSARY.md](../docs/GLOSSARY.md), and [AGENTS.md](../AGENTS.md).

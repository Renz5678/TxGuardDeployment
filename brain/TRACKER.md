# Operational checkpoint

Updated on 8 December 2026.

## Current state

- `T01`–`T11b`, opt-in Live Ledger (`D14`, PR #19), `M2` prep (PR #20), UI polish (PRs #21, #24), audit hardening (PRs #22, #23), and sequence-first UI revamp (PR #25) are merged into `origin/dev` (`ce09ecd`).
- `M1` and `M2` technical audits passed (`100%` rules `R1`–`R14`, `99.13%` engine branch coverage, `G01`–`G21`, `P01`–`P08`, zero non-pure imports).
- Verified on `origin/dev` (`ce09ecd`): `typecheck`, `lint`, `format:check`, `26/26` Vitest files (`228/228` tests), offline `dist/` (`112` files, `0` Live Ledger chunks or CDN URLs), `15/15` offline E2E, `2/2` Live Ledger E2E, `81/81` valid Markdown links, and GitHub CI run `47994350782`.

## Next authorized action

Merge `renz-v2-M2` (refreshed checkpoints and post-PR-#25 user/presentation docs) into `dev`. Complete the teammate offline dry-run of `README.md`, `docs/USER_GUIDE.md`, and `docs/PRESENTATION_NOTES.md`, then open and merge the `dev` to `main` release PR with recorded teammate approval.

## Open follow-up

- `D09`: confirm 17-page proposal PDF differences (`SAVE(a)` on `Z₀`, Python, streaming) with the instructor before claiming academic conformance.

## References

- [FOR-DEVS.md](../FOR-DEVS.md), [PLAN.md](../docs/PLAN.md), [MODULES.md](../docs/MODULES.md), [DECISIONS.md](../docs/DECISIONS.md), [VERIFICATION.md](../docs/VERIFICATION.md), [GLOSSARY.md](../docs/GLOSSARY.md), [SUPABASE_GUIDE.md](../docs/SUPABASE_GUIDE.md), and [AGENTS.md](../AGENTS.md).

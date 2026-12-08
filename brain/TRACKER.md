# Operational checkpoint

Updated on 8 December 2026.

## Current state

- `T01`–`T11b`, opt-in Live Ledger (`D14`, PR #19), `M2` prep (PR #20), UI polish (PRs #21, #24), audit hardening (PRs #22, #23), sequence-first UI revamp (PR #25), and refreshed checkpoints (PR #26) are merged into `origin/dev` (`aeb8369`).
- `M1` and `M2` technical audits passed (`100%` rules `R1`–`R14`, `99.13%` engine branch coverage, `G01`–`G21`, `P01`–`P08`, zero non-pure imports).
- Verified on `origin/dev` (`aeb8369`): `typecheck`, `lint`, `format:check`, `26/26` Vitest files (`228/228` tests), offline `dist/` (`112` files, `0` Live Ledger chunks or CDN URLs), `15/15` offline E2E, `2/2` Live Ledger E2E, valid Markdown links, and GitHub CI run `47996314774`.

## Next authorized action

Merge `renz-v3-M2` (audit fixes: coverage threshold, `check:dist` CI gate, localhost-only Docker ports, `npm audit fix`, `D15`) into `dev`. Complete the teammate offline dry-run of `README.md`, `docs/USER_GUIDE.md`, and `docs/PRESENTATION_NOTES.md`, then open and merge the `dev` to `main` release PR with recorded teammate approval.

## Open follow-up

- `D15`: team approval of accepted residual security risks (`dompurify` through Monaco, relaxed ledger TLS).
- `D09`: confirm 17-page proposal PDF differences (`SAVE(a)` on `Z₀`, Python, streaming) with the instructor before claiming academic conformance.

## References

- [FOR-DEVS.md](../FOR-DEVS.md), [PLAN.md](../docs/PLAN.md), [MODULES.md](../docs/MODULES.md), [DECISIONS.md](../docs/DECISIONS.md), [VERIFICATION.md](../docs/VERIFICATION.md), [GLOSSARY.md](../docs/GLOSSARY.md), [SUPABASE_GUIDE.md](../docs/SUPABASE_GUIDE.md), and [AGENTS.md](../AGENTS.md).

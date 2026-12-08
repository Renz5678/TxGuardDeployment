# Current phase

## P5 - Browser verification, docs, and release (M2 release gate)

Status is READY FOR RELEASE REVIEW on 8 December 2026 under balanced decisions `D01`–`D14`. Read [PLAN.md](../docs/PLAN.md#p5---browser-verification-docs-and-release) for `T11a`/`T11b` contracts, [SUPABASE_PLAN.md](../docs/SUPABASE_PLAN.md) for opt-in `D14` gates, and [VERIFICATION.md](../docs/VERIFICATION.md#release-checks) for `M2` release gates. All core tasks (`T01`–`T11b`) and PRs #19–#25 are merged on `origin/dev` (`ce09ecd`).

## Active focus

- Final `M2` release review (`renz-v2-M2` PR to `dev`, then `dev` to `main` release PR): refresh release checkpoints and post-PR-#25 docs, complete teammate classroom dry-run, confirm `D09` status, and record formal teammate approval before merging to `main`.

## Exit checklist

- [x] `M1` engine audit (`T02`–`T05`), `P3` panels (`T06`–`T09`), `P4` workspace integration (`T10`, PR #15), `T11b` (PR #16), `T11a` (PR #17), opt-in Live Ledger (`D14`, PR #19), `M2` prep (PR #20), UI polish (PRs #21, #24), audit hardening (PRs #22, #23), and sequence-first UI revamp (PR #25) merged into `dev`.
- [x] Full `M2` technical audit verified on `origin/dev` (`ce09ecd`): `26/26` Vitest files (`228/228` tests, `99.13%` engine branch coverage), offline `dist/` isolation (`0` Live Ledger chunks, `0` CDN URLs), `15/15` offline Playwright E2E specs, `2/2` Live Ledger Playwright E2E specs, strict TypeScript/ESLint/Prettier (CI `47994350782`), and `81/81` valid Markdown links.
- [ ] Merge `renz-v2-M2` (refreshed checkpoints and post-PR-#25 docs) into `dev` with teammate approval.
- [ ] Complete teammate classroom dry-run (`README.md`, `docs/USER_GUIDE.md`, `docs/PRESENTATION_NOTES.md`) and confirm `D09` instructor conformance status.
- [ ] Open and merge the `dev` to `main` release PR with recorded teammate approval and passing CI.

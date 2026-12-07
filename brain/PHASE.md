# Current phase

## P5 - Browser verification, docs, and release (M2 release gate)

Status is READY FOR RELEASE REVIEW on 7 December 2026 under balanced decisions `D01`–`D14`. Read [PLAN.md](../docs/PLAN.md#p5---browser-verification-docs-and-release) for `T11a`/`T11b` contracts, [SUPABASE_PLAN.md](../docs/SUPABASE_PLAN.md) for opt-in `D14` gates, and [VERIFICATION.md](../docs/VERIFICATION.md#release-checks) for `M2` release gates. All core tasks (`T01`–`T11b`) and PRs #19–#22 are merged on `origin/dev` (`9662d2f`).

## Active focus

- Post-audit hardening (`renz-v2-audit-fixes` PR to `dev`, then `dev` to `main` release PR): isolate `dist-ledger/` from offline `dist/`, enforce Ledger API CSRF/localhost guards, harden DB URI/TLS handling, refresh checkpoints, complete teammate dry-run, and record formal teammate approval before merging to `main`.

## Exit checklist

- [x] `M1` engine audit (`T02`–`T05`), `P3` panels (`T06`–`T09`), `P4` workspace integration (`T10`, PR #15), `T11b` (PR #16), `T11a` (PR #17), `M2` prep (PR #20), UI polish (PR #21), audit cleanup (PR #22), and opt-in Supabase demo (`D14`, PR #19) merged into `dev`.
- [x] Full audit and hardening verified on `renz-v2-audit-fixes`: `26/26` Vitest files (`223/223` tests, `99.13%` engine branch coverage), offline `dist/` isolation (`0` Live Ledger chunks), `14/14` offline Playwright E2E specs, `2/2` Live Ledger Playwright E2E specs, strict TypeScript/ESLint/Prettier, and `0` broken Markdown links.
- [ ] Merge `renz-v2-audit-fixes` into `dev` with teammate approval.
- [ ] Complete teammate classroom dry-run (`README.md`, `docs/USER_GUIDE.md`, `docs/PRESENTATION_NOTES.md`) and confirm `D09` instructor conformance status.
- [ ] Open and merge the `dev` to `main` release PR with recorded teammate approval and passing CI.

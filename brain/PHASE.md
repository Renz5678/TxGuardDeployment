# Current phase

## P5 - Browser verification, docs, and release (M2 release gate)

Status is READY FOR RELEASE REVIEW on 7 December 2026 under balanced decisions `D01`–`D13`. Read [PLAN.md](../docs/PLAN.md#p5---browser-verification-docs-and-release) for `T11a`/`T11b` contracts and [VERIFICATION.md](../docs/VERIFICATION.md#release-checks) for `M2` release gates. All implementation tasks (`T01`–`T11b`) are merged on `origin/dev` (`a65d8c6`).

## Active focus

- `M2` release preparation (`renz-v1-M2` PR to `dev`, then `dev` to `main` release PR): align release checkpoints, keep Docker Playwright E2E stable at `workers: 1`, complete teammate dry-run, and record formal teammate approval before merging to `main`.

## Exit checklist

- [x] `M1` engine audit (`T02`–`T05`), `P3` panels (`T06`–`T09`), `P4` workspace integration (`T10`, PR #15), `T11b` (PR #16), and `T11a` (PR #17) merged into `dev`.
- [x] `M2` **Neon** technical audit verified on `dev` (`a65d8c6`): `158/158` Vitest (`99.13%` engine branch coverage), fresh Docker build, `14/14` Docker Playwright E2E specs, strict TypeScript/ESLint/Prettier CI, offline bundle, and `MODULES.md` readability trace.
- [ ] Merge `renz-v1-M2` into `dev` with teammate (`Dev A`) approval.
- [ ] Complete teammate classroom dry-run (`README.md`, `docs/USER_GUIDE.md`, `docs/PRESENTATION_NOTES.md`) and confirm `D09` instructor conformance status.
- [ ] Open and merge the `dev` to `main` release PR with recorded teammate approval and passing CI.

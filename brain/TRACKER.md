# Operational checkpoint

Updated on 7 December 2026.

## Current state

- `T01`–`T11b` (including `T10` PR #15, `T11b` PR #16, and `T11a` PR #17) are merged into `origin/dev` (`a65d8c6`, CI run `47731149692` passed).
- `M1` engine audit passed (`100%` rules `R1`–`R14`, `99.13%` engine branch coverage, `G01`–`G21`, `P01`–`P08`).
- `M2` **Neon** technical release audit passed on `origin/dev` (`a65d8c6`): `20/20` Vitest files (`158/158` tests, `99.13%` engine branch coverage), fresh Docker build, `14/14` Docker Playwright E2E specs against `dist/`, offline Monaco worker verification, `0` security/`any`/external-URL issues, and `75/75` valid Markdown links.
- Release-prep branch `renz-v1-M2` updates checkpoints, locks `workers: 1` in `playwright.config.ts` for reliable local Docker E2E, deduplicates E2E step assertions into `e2e/helpers.ts`, links `docs/PRESENTATION_NOTES.md` in `README.md`, and removes unused `formatters.ts` exports.

## Next authorized action

Obtain teammate review (including `Dev A` sign-off for `T11b` file updates) and merge `renz-v1-M2` into `dev`. Complete the teammate offline dry-run of `docs/USER_GUIDE.md` and `docs/PRESENTATION_NOTES.md`, then open and merge the `dev` to `main` release PR with recorded teammate approval.

## Open follow-up

- `D09`: confirm 17-page proposal PDF differences (`SAVE(a)` on `Z₀`, Python, streaming) with the instructor before claiming academic conformance.

## References

- [FOR-DEVS.md](../FOR-DEVS.md), [PLAN.md](../docs/PLAN.md), [MODULES.md](../docs/MODULES.md), [DECISIONS.md](../docs/DECISIONS.md), [VERIFICATION.md](../docs/VERIFICATION.md), [GLOSSARY.md](../docs/GLOSSARY.md), and [AGENTS.md](../AGENTS.md).

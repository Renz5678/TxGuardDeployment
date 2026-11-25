# Current phase

## P1 - Reproducible scaffold

Status is AUTHORIZED on 25 November 2026. Phase P0 exited with D06–D11 approvals recorded in [DECISIONS.md](../docs/DECISIONS.md) and [VERIFICATION.md](../docs/VERIFICATION.md).

Read [PLAN.md](../docs/PLAN.md#p1---reproducible-scaffold) for the T01 contract and [FOR-DEVS.md](../FOR-DEVS.md) for the task branch and handoff rules. This file contains the current phase only.

## Assigned work

- `T01` (Dev A): Set up Vite, strict TypeScript, Vitest, npm lockfile (`package-lock.json`), `.nvmrc` (Node 26), `.gitignore`, `src/engine/config.ts`, `src/engine/types.ts`, and a finite contract test.

## Exit checklist

- [ ] Verify the four required coding skills (UB-mode, Ponytail Ultra, TypeScript best practices, effect-ts) and workhorse model in the execution environment.
- [ ] Create a task branch from `origin/dev` (for example, `feat/t01-scaffold`).
- [ ] Set up Vite, strict TypeScript, Vitest, npm lockfile (`package-lock.json`), `.nvmrc` (Node 26, verifying Vite/Vitest/Playwright compatibility), and `.gitignore`.
- [ ] Publish `src/engine/config.ts` (`ID = {a,b,c,d,e}`) and `src/engine/types.ts` with `tokenize`, `stepTransition`, and `formatDiagnostic` signatures.
- [ ] Pass a fresh lockfile install, strict TypeScript type check, and finite Vitest contract test.
- [ ] Open a PR to `dev`, get one teammate review, merge into `dev`, and share the verified revision, commands, and environment.
- [ ] Record P1 exit evidence in `docs/VERIFICATION.md` and authorize Phase P2 (`T02`–`T05`).

Note: Confirm Dev A–Dev D teammate names (`D11`), measure 100-statement runs before locking the final `D08` cap, and resolve `D09` with the instructor before final grading.

# Current phase

## P1 - Reproducible scaffold

Status is AUTHORIZED on 25 November 2026 under balanced decisions `D01`–`D13`. Read [PLAN.md](../docs/PLAN.md#p1---reproducible-scaffold) for the `T01` contract and [FOR-DEVS.md](../FOR-DEVS.md) for per-task dependency gates and run-once Docker setup. This file covers Phase `P1` only.

## Assigned work

- `T01` (**Dev A · Joe The Mark · Neon**): Set up Vite, strict TypeScript, Vitest, Docker (`Dockerfile`, `docker-compose.yml`, `.dockerignore` using Playwright + Node `22` LTS), `.nvmrc` (`22`), `package.json` (`engines.node >= 22`), `package-lock.json`, `.gitignore` (ignoring `.txguard-setup-done`), `src/engine/config.ts`, `src/engine/types.ts`, `src/stores/types.ts` (`SimulationFrame` + UI callbacks), `src/test/setup.ts`, and a finite contract test.

## Exit checklist

- [ ] Check the three coding skills (`UB-mode`, `Ponytail` Ultra, `TypeScript best practices`) or log warn-and-fallback to `AGENTS.md` core rules (`effect-ts` retired).
- [ ] Create a fresh task branch `jm-v1-T01` from latest `origin/dev` (never commit directly to `dev` or `main`, and never reuse one branch across two tasks).
- [ ] Build the Playwright + Node `22` LTS Docker container and verify `npm ci`, strict TypeScript, and finite contract tests in both Docker and host `Node >= 22` fallback.
- [ ] Publish `src/engine/config.ts` (`ID = {a,b,c,d,e}`), `src/engine/types.ts`, `src/stores/types.ts`, and `src/test/setup.ts`.
- [ ] Merge the teammate-reviewed PR into `dev` and notify `Dev B` (Ali), `Dev C` (Renz), and `Dev D` (Bea) to unlock `T02`–`T05`, `T07`, and `T08`–`T09`.
- [ ] Confirm `D09` 17-page proposal PDF differences with the instructor before final grading.

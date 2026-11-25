# Planning and workhorse workflow

## Planning route

`ask-matt` and `grilling` / `grill-with-docs` shaped the project specification, glossary, and decision register. Task headings in [PLAN.md](PLAN.md) act as the local tracker, [REQUIREMENTS.md](REQUIREMENTS.md) and [MODULES.md](MODULES.md) hold specifications and contracts, and [DECISIONS.md](DECISIONS.md) holds approvals.

## Model routing

| Role | Active route | Responsibility |
|---|---|---|
| Lead & core reviews | **Neon** | Coordinate tasks, integration, `M1`/`M2` audits, and `Dev A`/`Dev B`/`Dev C` tasks (`T01`, `T03`–`T07`, `T10`, `T11a`, `T11b`). |
| Fixtures & visual UI (`Dev D` · Bea) | **Hydrogen** | Own Hydrogen-suitable tasks (`T02` fixtures, `T08` stack/trace UI with `GSAP`, `T09` inline `<svg>` diagram and rules table). |

Under `D03` (revised 25 November 2026), dual-model (`Astra`) audits are retired, and Codex or OpenAI-related services are completely optional. Teammate PR approval (`R1`–`R14` check on engine PRs) and **Neon** milestone reviews at `M1` and `M2` govern quality.

## Required skills

Check and activate these three skills in the execution environment before coding (`effect-ts` was removed under `D05`):

| Skill | Local location (Lead reference) | Required application |
|---|---|---|
| `UB-mode` | `/Users/macbook/.codex/skills/ub-mode/SKILL.md` (or Antigravity `ub-mode`) | Behavior-first tests, pure boundaries, readable types, root-cause fixes, and real command evidence. |
| `Ponytail` | `/Users/macbook/.gemini/config/plugins/ponytail/skills/ponytail/SKILL.md` | Activate **Ultra** for coding. Push back on bloat and keep the smallest complete change. |
| `TypeScript best practices` | `/Users/macbook/.gemini/config/plugins/pstack/skills/typescript-best-practices/SKILL.md` | Apply Type System Discipline first: safe variants, exhaustive branches, and boundary narrowing. |

If a teammate's laptop lacks a local skill plugin, warn once in the task output and apply the core rules in [AGENTS.md](../AGENTS.md#workhorse-rules) instead of blocking progress.

## Dispatch checklist

1. Check the per-task dependency gate in [FOR-DEVS.md](../FOR-DEVS.md#per-task-dependency-gates) and apply the cross-developer dependency rule in [AGENTS.md](../AGENTS.md).
2. Read the task contract, file ownership, and acceptance checks from [PLAN.md](PLAN.md) and [MODULES.md](MODULES.md).
3. Verify `Neon` or `Hydrogen` assignment and check the three required skills (warn-and-fallback to `AGENTS.md` if missing locally).
4. Create one fresh branch per task from latest `origin/dev` using `<dev>-v1-<TaskID>` (`jm`, `ali`, `renz`, or `bea`; example: `jm-v1-T01`). Never commit directly to `dev` or `main`, and never reuse one branch across two tasks (for example, keep `bea-v1-T08` and `bea-v1-T09` separate).
5. Run commands inside Docker (`docker compose run --rm app npm run ...`) or host `npm` (`Node >= 22`) after running `setup for dev A/B/C/D`.
6. Write short ASD-STE100 pseudocode comments first, write failing behavior tests, then implement and prune obvious comments while retaining key invariants.
7. Open a PR to `dev`, obtain one teammate review (`R1`–`R14` for engine PRs), merge, and notify the next task owner.

Workhorses edit only their assigned task files and never modify central docs (`docs/`, `brain/`, `FOR-DEVS.md`) independently. Report conflicts to the Lead (**Neon**).

## Controlled-language file workflow

Write comments as short imperative steps. Use one action per sentence. Keep technical identifiers exact. Use positive instructions where possible.

```text
Read one operation.
Apply its input transition.
Record the before and after stack.
Complete each forced ε move before the next operation.
Stop when the state reaches qreject.
```

After verification, keep invariants (for example, `B`-boundary stop, ε ordering, `GSAP` context cleanup, `Monaco` worker isolation) and remove redundant step-by-step comments.

## Brain maintenance

`brain/PHASE.md` and `brain/TRACKER.md` are the two live operational files. Keep `brain/TRACKER.md` at 200 lines or fewer and 400 words or fewer, summarizing current phase, last verified action, next authorized action, open risks, and references. `brain/PHASE.md` tracks only the active milestone focus. Update both only via the designated checkpoint writer after verified evidence.

## Commit and PR messages

Keep each commit focused on one change. Write a short subject with an action verb and task ID when applicable (example: `T04: Test R14 for each stack top`).

Write PR titles and descriptions in ASD-STE100 controlled English. Name the task and change in the title. List what changed, why, affected `R1`–`R14` rules, exact Docker/host checks run, and any pending downstream dependency. Attach a screenshot or short video for UI changes.

# Planning and workhorse workflow

## Planning route

ask-matt was used to select the planning route. The existing conversation supplies the project intent. Setup, grill-with-docs, to-spec, and to-tickets informed source alignment, boundary questions, requirements, and task decomposition. writing-for-agents informed the startup instructions and document links.

The user's requested docs and brain structure takes precedence over default skill storage paths. The custom local issue tracker is the task headings in PLAN.md. The specification is REQUIREMENTS.md plus the linked architecture/contracts. DECISIONS.md holds approval records. Use each task ID to fetch and update a ticket. There is no separate publication step or remote issue action in this planning phase. Task proposals await approval under D10.

This adaptation avoids a duplicate .scratch tracker and triage-label system. No triage flow is selected. The complete roadmap fits the current planning package. A separate Wayfinder map is unnecessary unless future questions require a multi-session decision investigation.

## Model routing

| Role | Requested route | Responsibility |
|---|---|---|
| Lead | GPT 6.2 Astra Medium/High | Requirements, consequential design review, task decomposition, approval escalation, and independent second audit. |
| Vice | Orchestrator (Argon), Antigravity | Integration coordination, workhorse consolidation, first general audit, and blocker reporting. |
| Workhorse | GPT 6.1 Sol High | Scaffold, reference fixtures, tokenizer, and editor/result tasks. |
| Workhorse | GPT 6.2 Sol High | Transitions, validator, controller, integration, and release checks. |
| Workhorse | Gemini 4 Hydrogen High | Stack/trace and state-diagram presentation tasks. |

These are requested routes. They do not certify runtime availability or identify the author of this planning session. Check model listings at dispatch. The earlier environment listed Argon and Hydrogen and exposed both Sol routes. Recheck before work begins. Decompose a difficult task before escalating it to the Lead. Escalate if decomposition would compromise correctness.

## Required skills

The user supplied the following skill locations. Resolve equivalent installed locations in each workhorse environment. Record the loaded version and activation in the task evidence. A path on the Lead's machine does not establish activation elsewhere.

| Skill | Supplied location | Required application |
|---|---|---|
| UB-mode | /Users/macbook/.codex/skills/ub-mode/SKILL.md | Behavior-first checks, pure boundaries, readable types, root-cause fixes, and evidence. |
| Ponytail | /Users/macbook/.codex/plugins/cache/ponytail/ponytail/5.3.3/skills/ponytail/SKILL.md | Activate Ultra for coding. Question unnecessary work and keep the smallest complete change. |
| TypeScript best practices | /Users/macbook/.codex/plugins/cache/pstack-claude/pstack/0.9.143/skills/typescript-best-practices/SKILL.md | Read Type System Discipline first. Use safe variants, exhaustive handling, and boundary narrowing. |
| effect-ts | /Users/macbook/.agents/skills/effect-ts/SKILL.md | Install Effect only at authorized setup. Read the installed Effect guide before using its APIs. |

The earlier session found Ponytail and UB-mode files for Codex and Antigravity. Activation and all four skills in each future worker remain unverified. Crapper, Dryer, and Mutator were unavailable in the earlier tool inventory. The user approved project verification gates instead of mandatory auxiliary tools. Keep an action/reason summary in task evidence and the bounded checkpoint. Automatic push instructions do not override authorization.

## Dispatch checklist

1. Confirm that the task is authorized and all required decisions are approved. Check `FOR-DEVS.md` (`D13`) and `brain/TRACKER.md` for upstream dependencies and enforce the strict cross-developer warning rule in [AGENTS.md](../AGENTS.md) before proceeding if any `[CROSS-DEV-DEP]` prerequisite is incomplete.
2. Read its requirements, ownership, inputs, outputs, and acceptance checks from `docs/PLAN.md` and `FOR-DEVS.md`. Strictly ignore `<FOLDER_NAME_UPPERCASE>.md` folder guides unless the user explicitly instructs otherwise.
3. Verify the selected model and four required skills in that execution environment.
4. Activate the required skills and record their names, versions, and limitations.
5. Use an isolated branch/worktree if supported and authorized. Otherwise serialize writers.
6. Assign only the owned files. Lock shared contracts before parallel tasks begin.
7. Write the file-comment pseudocode, review the behavior, and write the failing behavior check.
8. Implement and verify the task. Prune comments to important concepts. Do not read or edit `<FOLDER_NAME_UPPERCASE>.md` guides unless explicitly instructed by the user or during an authorized documentation sync.
9. Return changed paths, checks and results, observed limitations, and the candidate revision or hashes (plus any explicitly requested folder-guide updates).
10. Argon reviews and integrates the result. The Lead or Vice updates the checkpoint after verification.

Do not let a workhorse edit another task's contracts, central documents, or brain files. Report integration conflicts to the Vice. A worker may recommend a design change. The user retains decision authority.

## Controlled-language file workflow

Write comments as short imperative steps. Use one action per sentence. Keep technical identifiers exact. Use the same term for the same concept. Use positive instructions when possible. Review the prose manually against the ASD-STE100 writing target. Do not claim certified compliance without a suitable review.

Example draft pseudocode for the validator follows.

```text
Read one operation.
Apply its input transition.
Record the before and after stack.
Complete each forced ε move before the next operation.
Stop when the state reaches qreject.
```

After verification, retain the ε-ordering and rejection invariants if the code needs them. Remove line-by-line descriptions that repeat readable code. Review variable names, nesting, and the number of files needed to follow one command.

Under `D12` in [DECISIONS.md](DECISIONS.md) and [AGENTS.md](../AGENTS.md), every tracked project folder maintains a human-only `<FOLDER_NAME_UPPERCASE>.md` guide written in ASD-STE100 controlled English (`Purpose`, `Files in this folder` plus `Subfolders` where present, `Connections to outside folders`, and `Workflow pseudocode (ASD-STE100)`). AI agents strictly ignore these files by default to save context tokens, and update them only when explicitly instructed by the user or during an authorized documentation sync.

## Brain maintenance

`brain/BRAIN.md` is the human-only static folder guide for `brain/` (ignored by AI agents unless instructed), while `brain/PHASE.md` and `brain/TRACKER.md` remain the only two operational live-state files. TRACKER.md is a checkpoint, not an unlimited action log. Keep it at 200 lines or fewer and 400 words or fewer. Include the current phase/status, last verified action, next authorized action, blockers, and relevant task/revision references. Keep the latest completed evidence concise. Put durable details in the task or verification record before compacting.

PHASE.md contains only the current major phase, its smaller steps, evidence references, and an exit checklist. When a phase passes, the Lead or Vice records its evidence in VERIFICATION.md or PLAN.md, then replaces PHASE.md with the next phase's checklist. Preserve approval references in DECISIONS.md. Do not mark a phase complete from generated code alone.

## Repository operations

The inspected folder has no Git repository. No commit, branch, PR, or release is claimed. Git setup, remote creation, push, tagging, and publication require the applicable authorization. Keep the current source baseline in place. Add CI only when its approved host and repository exist.

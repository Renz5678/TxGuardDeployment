# `output/`

Status: `ACTIVE (team discussion artifacts)`
Owner tasks: `Planning and Lead` (see [PLAN.md](../docs/PLAN.md)).

## Purpose

This folder holds non-code presentation files and group discussion briefs for TxGuard Studio.
It does not hold authoritative formal specifications, planning records, or production web builds.
The immutable specification stays in [TxGuard_Studio_Source_of_Truth_Audited.md](../TxGuard_Studio_Source_of_Truth_Audited.md) and durable plans stay in [docs/](../docs/README.md).

## Subfolders

| Subfolder | Guide | Owner tasks | Role |
|---|---|---|---|
| `pdf/` | [pdf/README.md](pdf/README.md) | Planning and Lead | Holds generated PDF briefs shared with teammates for review. |

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `README.md` | EXISTING | Planning | Explains the `output/` folder scope, subfolder guide, and non-authoritative boundary. |

## Connections to outside folders

- **Receives input from:** Planning summaries derived from [docs/](../docs/README.md) for group review.
- **Sends output or calls into:** Provides readable briefs to teammates. Never imported by [src/](../src/README.md) or [e2e/](../e2e/README.md).
- **Boundary rules:** Resolve any contradiction between files in `output/` and the formal model by checking [TxGuard_Studio_Source_of_Truth_Audited.md](../TxGuard_Studio_Source_of_Truth_Audited.md) and [DECISIONS.md](../docs/DECISIONS.md).

## Workflow pseudocode (ASD-STE100)

```text
Store discussion and presentation exports inside output/ subfolders.
Keep formal requirements and task ownership in docs/ instead of output/.
Point teammates to pdf/README.md when sharing the planning brief.
Keep application source in src/ independent of output/.
```

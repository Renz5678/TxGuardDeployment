# `output/pdf/`

Status: `ACTIVE (existing group planning brief)`
Owner tasks: `Planning and Lead` (see [PLAN.md](../../docs/PLAN.md)).

## Purpose

This folder holds exported PDF documents used for team discussion and planning review.
It does not override the formal transition rules or the engineering plan in [docs/](../../docs/README.md).

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `README.md` | EXISTING | Planning | Explains the PDF brief folder, its contents, and its authority boundary. |
| `TxGuard_Studio_Group_Planning_Brief.pdf` | EXISTING | Planning | Summarizes the Studio planning direction for group discussion, noting the `D09` proposal warning. |

## Connections to outside folders

- **Receives input from:** Summarizes planning context from [docs/](../../docs/README.md) for teammate review.
- **Sends output or calls into:** Read by teammates during P0 review. Never imported by [src/](../../src/README.md) or [e2e/](../../e2e/README.md).
- **Boundary rules:** Compare any formal rule question against [TxGuard_Studio_Source_of_Truth_Audited.md](../../TxGuard_Studio_Source_of_Truth_Audited.md) and decision `D09` in [DECISIONS.md](../../docs/DECISIONS.md). Do not edit existing binary PDFs during documentation updates.

## Workflow pseudocode (ASD-STE100)

```text
Open TxGuard_Studio_Group_Planning_Brief.pdf for a concise group overview.
Check docs/DECISIONS.md for current approval status and the D09 proposal warning.
Use TxGuard_Studio_Source_of_Truth_Audited.md as the authority for formal DPDA rules.
```

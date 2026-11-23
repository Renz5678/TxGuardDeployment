# Debugging and verified lessons

## Current record

There is no implemented application to diagnose. No runtime bug is asserted. The proposal-version conflict is a documented source discrepancy under D09. Anticipated risks are listed below.

## Debugging procedure

1. Record the exact source, fixture ID, runtime, and candidate revision or hashes.
2. Reproduce the failure through tokenize/validate or the normal application entry.
3. Identify the first differing rule, state, stack, physical line, or selected frame.
4. Compare that configuration with the formal transition table.
5. Add a failing behavior check for the verified defect.
6. Fix the first incorrect operation in the shared owner module.
7. Run the relevant rule, integration, and browser checks.
8. Record the observed cause, change, and verification evidence.

For a UI mismatch, compare the final verdict with the selected frame first. Verify that the panels use the same frame index. For an ε line mismatch, check the initiating operation's physical line. For a delayed playback change after editing, inspect timer cleanup and run invalidation.

## Anticipated technical risks

| Risk | Check or mitigation | Task |
|---|---|---|
| SAVE rule copied from the conflicting PDF | Keep R2b/G04 and gate academic claims on D09. | T04, M1 |
| ε moves hidden inside one input event | Assert full G08/G09 event paths. | T05 |
| Search restores discarded frames on rejection | Check G11/G12 snapshots and final stack. | T05 |
| Open scopes shown as a failure | Check G02/G15 result language. | T06 |
| Source line confused with frame or token index | Include blank lines and multiple ε events in tests. | T03, T05, T07 |
| Multiple stores or mutable snapshots disagree | Select one immutable run frame for every view. | T07, T10 |
| Monaco workers or fonts depend on internet access | Block external requests against the production build. | T01, T11 |
| Snapshot copies grow too large | Measure O(T × D) storage and approve application limits. | T10, T11 |
| Effect spreads through pure rule code | Review dependency direction and the agreed schema boundary. | M1, M2 |
| Agent process creates more work than the app | Review handoffs, duplicate records, and unused helpers at both milestones. | M1, M2 |

## Verified bug entry format

When a defect is reproduced, record its ID, observed behavior, affected requirement, exact reproduction, first incorrect configuration, root cause, changed paths, regression test, and passing evidence. Link its fixing revision when available. Add a lesson only after the verification confirms it.

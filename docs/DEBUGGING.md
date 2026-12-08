# Debugging and verified lessons

## Current record

`T01`–`T09` are merged into `origin/dev`, and `T10` workspace integration is active on `ali-v1-T10`. The proposal-version conflict remains tracked under `D09`. Anticipated technical risks under the balanced stack (`Monaco`, inline `<svg>`, `GSAP`, Docker Playwright, `1,000`-op cap) and verified fixes are listed below.

## Debugging procedure

1. Record the exact source input, fixture ID, environment (Docker container or host `Node >= 22`), and candidate commit hash.
2. Reproduce the failure through `tokenize`/`validate` or the integrated app entry (`App.tsx`).
3. Identify the first differing rule, state, stack, physical line, or selected `SimulationFrame`.
4. Compare that configuration with the formal transition table in `TxGuard_Studio_Source_of_Truth_Audited.md`.
5. Add a failing behavior test for the verified defect.
6. Fix the root cause once in the owning module.
7. Run the relevant unit, integration, and Docker Playwright checks.
8. Record the cause, fix commit, and test evidence.

For a UI mismatch, compare the final verdict with `SimulationFrame.frameIndex` first and check that all panels read the same store snapshot. For an ε line mismatch, check the initiating operation's physical line. For delayed playback after editing, check interval timer disposal.

## Anticipated technical risks

| Risk | Check or mitigation | Task |
|---|---|---|
| `SAVE` rule copied from conflicting 17-page PDF | Keep `R2b`/`G04` per audited v1.0.1 and reconcile `D09` with the instructor. | T04, M1 |
| ε moves hidden inside one input event | Assert full `G08`/`G09` event paths. | T05 |
| Search restores discarded frames on rejection | Check `G11`/`G12` snapshots and final remaining stack. | T05 |
| Open scopes shown as a failure | Check `G02`/`G15` status and informational counts. | T06 |
| Source line confused with frame or token index | Include blank lines and multi-ε runs in tests. | T03, T05, T07 |
| Multiple stores or mutable snapshots disagree | Derive every view from one `SimulationFrame` and copy stack arrays. | T07, T10 |
| Monaco workers or fonts require network access | Bundle Monaco workers locally in Vite and verify with requests blocked. | T06, T11b |
| `GSAP` leaves stale tweens on rapid seek or ignores reduced motion | Wrap animations in `gsap.context()` cleanup and bypass under `prefers-reduced-motion`. | T08, M2 |
| `1,000`-op cap mislabeled or 100-stmt playback lags | Test `999`/`1,000`/`1,001` (`APPLICATION LIMIT` distinct from `REJECTED`) and verify 100-statement navigation. | T07, T10, T11b |
| Docker image build or host Node version mismatch | Pin Playwright + Node `22` LTS in `Dockerfile` and test host `npm` fallback (`Node >= 22`). | T01, T11b |

## Verified bug entry format

When a defect is reproduced, record its ID, observed behavior, affected requirement, exact reproduction, first incorrect configuration, root cause, changed files, regression test, and passing check output.

### BUG-001 - Invisible Monaco active playback line decoration

- Observed behavior: Active line highlighting in Monaco rendered transparent (`rgba(0, 0, 0, 0)`), and rejection lines relied on an accidental utility color match without opacity.
- Affected requirement: `F10`, `Q04`.
- Reproduction: Load `G12` in Chromium, click `Validate`, and click `Next transition`.
- Root cause: Monaco strips `/` from decoration `className` values (`bg-sky-100/70` became `bg-sky-100 70`), so Tailwind opacity utilities did not match.
- Fix: Added slash-free `.monaco-editor .txguard-line-active` and `.monaco-editor .txguard-line-rejected` rules in `src/styles/globals.css` and updated `src/components/editor/SequenceEditor.tsx`.
- Verification: Verified in `SequenceEditor.monaco.test.tsx` and Docker Chromium against `dist/`.

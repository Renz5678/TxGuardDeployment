# `src/components/editor/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T06` (grammar and help copy gated on `D06` and `D07`; see [PLAN.md](../../../docs/PLAN.md) and [DECISIONS.md](../../../docs/DECISIONS.md)).

## Purpose

This folder holds the Monaco sequence editor, example picker, physical-line highlighting, inline diagnostic indicators, grammar help, and accessible non-Monaco text summary.
It displays sequence text and reports user edits or focus requests cleanly.
It does not tokenize commands or decide acceptance, which belongs in [engine/](../../engine/ENGINE.md).
AI agents strictly ignore `EDITOR.md` unless the user explicitly instructs them to read or update it.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `EDITOR.md` | EXISTING | Planning | Human-only folder guide. Explains the editor folder, component contract, offline Monaco rule, and tests. |
| `SequenceEditor.tsx` | PLANNED | T06 | Renders Monaco, curated sample selection, line markers, notation help, and accessible summary. |
| `SequenceEditor.test.tsx` | PLANNED | T06 | Tests input edits, real-engine diagnostic line focus, sample descriptions, and screen-reader text. |

## Connections to outside folders

- **Receives input from:** Receives source text, active triggering line, parse diagnostics, and edit callbacks from [app/](../../app/APP.md) and [stores/](../../stores/STORES.md); reads curated examples from [data/](../../data/DATA.md); reads identifier constants and readonly types from [engine/](../../engine/ENGINE.md); uses controls from [ui/](../ui/UI.md).
- **Sends output or calls into:** Sends edit, sample-load, and validate actions upward to [stores/](../../stores/STORES.md) via [app/](../../app/APP.md) callbacks.
- **Boundary rules:** Bundle Monaco workers locally for offline operation under [VERIFICATION.md](../../../docs/VERIFICATION.md). Render sequence text safely as plain text. Provide a readable diagnostic and notation summary outside Monaco for screen-reader users.

## Workflow pseudocode (ASD-STE100)

```text
Display the current source text inside Monaco alongside approved command notation help.
Let the user pick a decoded example from src/data/ to load into the editor.
Report every text edit or example selection upward so src/stores/ stops playback.
Highlight the triggering physical line of the active playback frame or parse diagnostic.
Expose readable diagnostic lines and sequence text outside Monaco for assistive technology.
```

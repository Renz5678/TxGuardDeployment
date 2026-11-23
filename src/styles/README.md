# `src/styles/`

Status: `SCAFFOLDED (documentation only; no code implemented yet)`
Owner tasks: `T01` (base style shell) and `T10` (responsive layout, focus, contrast, and reduced-motion tokens; see [PLAN.md](../../docs/PLAN.md)).

## Purpose

This folder holds global stylesheets, Tailwind CSS entry directives, and shared accessibility and layout tokens for TxGuard Studio.
It ensures visible keyboard focus, adequate text contrast, responsive narrow-viewport framing, and `prefers-reduced-motion` support without network font dependencies.
It does not hold component logic or state management.

## Files in this folder

| File | Status | Owner | Role |
|---|---|---|---|
| `README.md` | EXISTING | Planning | Explains the `src/styles/` folder, planned stylesheet, and offline rules. |
| `globals.css` | PLANNED | T01, T10 | Defines the Tailwind entry, layout variables, focus styles, contrast tokens, and motion rules. |

## Connections to outside folders

- **Receives input from:** Processed during build and dev mode by root Vite and Tailwind configuration planned in `T01`.
- **Sends output or calls into:** Imported once by `main.tsx` in [src/](../README.md) to style [app/](../app/README.md) and all UI panels in [components/](../components/README.md).
- **Boundary rules:** Keep all fonts and CSS assets bundled locally. Never rely on external CDN font or stylesheet URLs. Enforce visible focus indicators and reduced-motion overrides across all panels.

## Workflow pseudocode (ASD-STE100)

```text
Import Tailwind base and theme layers inside globals.css.
Define high-contrast surface, text, border, and state color tokens.
Add visible keyboard focus outlines and narrow-viewport layout rules.
Add reduced-motion media rules for transitions and stack animations.
Import globals.css from src/main.tsx so every component shares one stylesheet.
```

# 0005 — Theming via design tokens

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

Differentiating from "one house style" tools requires *real* visual freedom: colors, spacing,
typography, layout, dark mode — without the user rewriting the theme's CSS or the engine.

## Decision

Appearance is **data**, exposed as **CSS custom properties** (design tokens, prefixed `--pd-*`),
with a **three-layer composition ladder**:

1. **Theme base CSS** — ships tokens for light **and** dark plus structural rules. Selection driven
   by `[data-scheme]`; layout skeleton by `[data-layout]` (`docs` / `wide` / `single`).
2. **User CSS files** (`theme.css: string[]`) — inlined **after** the theme; plain additive styling
   ("extra beautification") that needs no tool knowledge.
3. **Token overrides** (`theme.tokens` global, `theme.schemes.light`/`.dark` per scheme) — emitted as
   final `:root`/`[data-scheme]` blocks, so they always win. Highest leverage, lowest effort.

The engine composes these into a single `<style>` (portable, zero asset requests). A theme is any
package exporting a `ThemeModule` (`{ name, css(), render(ctx) }`) — `theme-default` is one such
package and gets no special treatment, guaranteeing themes stay swappable.

## Consequences

- (+) Re-skin in 3 lines; go deeper with CSS; go all the way with a custom theme package.
- (+) Light/dark both retintable independently; a11y contrast is the theme author's responsibility,
  surfaced in CONTRIBUTING.
- (–) Token surface must be *documented* as public API; a renamable variable is a breaking change →
  track tokens in the config reference and bump semver on token renames.

---
title: Theming
description: Appearance is data — tokens, schemes, layouts and user CSS.
order: 2
---

# Theming

The default theme reads its whole look from `--pd-*` CSS custom properties. You never edit the
theme to restyle — you layer on top of it through a three-rung ladder, each overriding the last:

1. **Theme base CSS** — tokens (light + dark) + structural rules.
2. **User CSS** — `theme.css: ['./my.css']`, inlined after the theme.
3. **Token overrides** — `theme.tokens` (global) and `theme.schemes.{light,dark}`.

```ts
export default defineConfig({
  theme: {
    layout: 'docs', // 'docs' | 'single' | 'wide'
    tokens: { '--pd-brand': '#6d5efc' },
    schemes: { dark: { '--pd-bg': '#0b0b12' } },
    css: ['./theme/custom.css'],
  },
});
```

## Swapping the whole theme

Themes are ordinary `ThemeModule` packages. Point `themeModule` at any one — or your own — and the
core is unchanged:

```ts
import { themeMinimal } from '@perfdocs/theme-minimal';
export default defineConfig({ themeModule: themeMinimal });
```

## Slots

Themes expose named **slots** (`header:start`, `content:end`, `body:end`, …). Plugins fill them via
the `slot:fill` hook, so custom chrome needs no theme source edits — see [Writing plugins](/guide/plugins).

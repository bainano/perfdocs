---
title: Theming
---

# Theming :art:

PerfDocs treats appearance as **data**. There are three layers, and you can use any subset.

## 1. Design tokens

Override any CSS variable from the theme via `theme.tokens`. This example re-branded the
accent and rounded the corners:

```ts
theme: {
  tokens: { '--pd-brand': '#6d5efc', '--pd-radius': '14px' },
  schemes: { dark: { '--pd-brand': '#8b7dff' } },
}
```

`tokens` apply to every scheme; `schemes.light` / `schemes.dark` retint one scheme only.

## 2. Your own CSS

Add stylesheets with `theme.css`. They are inlined **after** the theme, so they always win:

```ts
theme: {
  css: ['./theme/custom.css'];
}
```

This is the recommended way to do "extra beautification" without touching core.

## 3. Layout

Pick a skeleton, or register a whole new theme (Stage 3).

| layout   | use                                          |
| -------- | -------------------------------------------- |
| `docs`   | sidebar + content + on-this-page (this page) |
| `wide`   | content only, full width                     |
| `single` | centered article, no rails                   |

## Light & dark

The default theme ships both. The toggle in the header follows your system preference and
remembers your choice. Override either scheme's tokens freely — the page you are reading has
its brand color set through a token, not by editing the theme.

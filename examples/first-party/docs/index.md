---
title: Home
description: A site assembled entirely from official PerfDocs plugins.
---

# First-Party Plugins

This site is assembled **only** from `@perfdocs/plugin-*` packages plus two `build` options —
proof that the hook surface is enough to grow real features without touching the engine.

## Pick your package manager (tabs)

:::tabs
:::tab npm

```bash
npm i -D @perfdocs/cli
```

:::tab pnpm

```bash
pnpm add -D @perfdocs/cli
```

:::tab bun

```bash
bun add -d @perfdocs/cli
```

:::

## Everything composes (callouts + search + RSS + SEO)

::: tip Try it
Hit <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> and search this site — the index was generated at
build time by `@perfdocs/plugin-search`, no server involved.
:::

- **`@perfdocs/plugin-seo`** injects canonical + Open Graph tags and writes `sitemap.xml` / `robots.txt`.
- **`@perfdocs/plugin-rss`** publishes `feed.xml` from every page that declares a `date` frontmatter.
- **`@perfdocs/plugin-analytics`** adds a deferred, non-blocking analytics script.
- **Asset externalization + CSP**: the stylesheet ships as `assets/perfdocs.css` and a CSP meta is emitted.

Next: read [the changelog](/blog/first-release).

---
title: Getting Started
description: Create your first PerfDocs site.
order: 1
---

# Getting Started

## Install the CLI

:::tabs
:::tab npm

```bash
npm i -D @perfdocs/cli @perfdocs/core
```

:::tab pnpm

```bash
pnpm add -D @perfdocs/cli @perfdocs/core
```

:::tab bun

```bash
bun add -d @perfdocs/cli @perfdocs/core
```

:::

## Scaffold

```bash
npx perfdocs init docs-site   # writes perfdocs.config.ts + docs/index.md + .gitignore
```

## Run

```bash
npx perfdocs dev              # live-reload server at http://localhost:4173
npx perfdocs build            # static output in dist/
```

::: warning GitHub Pages
Serve under a sub-path by setting `site.base` (e.g. `'/perfdocs/'`). This very site does exactly
that.
:::

## Next steps

Add the [content pipeline](/guide/plugins#the-renderer-is-a-plugin), wire up [theming](/guide/theming),
or read the [config reference](/reference/config).

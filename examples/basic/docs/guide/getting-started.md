---
title: Getting started
---

# Getting started

This guide is the same content a real user would read — it is rendered by PerfDocs from a
plain Markdown file in `docs/`.

## Create a config

A PerfDocs site is one config file plus a folder of Markdown:

```ts
// perfdocs.config.ts
import { defineConfig } from '@perfdocs/core';

export default defineConfig({
  site: { title: 'My Product' },
  theme: { tokens: { '--pd-brand': '#6d5efc' } },
});
```

## Run it

```bash
npx perfdocs dev      # start the dev server with live reload
npx perfdocs build    # emit static HTML to ./dist
npx perfdocs preview  # serve the built output
```

## What happens on `dev`

1. The config is loaded and defaults are applied.
2. Plugins register their hooks.
3. Every `.md` under `docs/` is turned into a routed HTML page.
4. A local server serves it and rebuilds when you edit a file.

> Tip: navigation and the right-hand "On this page" list are generated automatically from
> your files and headings — no manual sidebar to maintain.

## Containers :zap:

The `@perfdocs/plugin-mdx` pipeline turns directives into styled callouts — no core changes:

::: tip You can add a title
Any container type the theme knows (`note`, `tip`, `warning`, `danger`) renders as a callout.
The text after the type becomes the title.
:::

::: warning Heads up
Containers are parsed by the **remark AST pipeline**, which is why they can be added entirely
from a plugin — the core never sees directive syntax.
:::

## Next

Read [Theming](/guide/theming) to change colors, layout and add your own CSS.

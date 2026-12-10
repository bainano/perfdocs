---
title: Writing Plugins
description: One hook API — config is data, behaviour is a plugin.
order: 3
---

# Writing Plugins

A plugin is a tiny object with a `setup(ctx)` that registers hooks. Nothing is privileged: search,
RSS, SEO and even the **Markdown renderer** are all plugins in this repo.

```ts
import type { Plugin } from '@perfdocs/core';

export function myPlugin(): Plugin {
  return {
    name: 'perfdocs:my',
    setup({ config, hooks }) {
      hooks.on('html:head', ({ page }) => `<meta name="x" content="${page.route}">`);
      hooks.on('slot:fill', ({ slot }) => (slot === 'footer:end' ? '<span>♥</span>' : undefined));
    },
  };
}
```

## The renderer is a plugin

`markdown:render` is a waterfall seeded with `''`; any plugin returning non-empty HTML **replaces**
the built-in renderer. That is how `@perfdocs/plugin-mdx` provides the full unified/remark/rehype
AST pipeline while the core carries zero unified dependencies.

## Hook reference

| Hook                 | Mode      | Use                                     |
| -------------------- | --------- | --------------------------------------- |
| `build:start`        | collect   | before discovery                        |
| `build:end`          | collect   | emit files (sitemap, RSS, search index) |
| `markdown:transform` | waterfall | edit source markdown                    |
| `markdown:render`    | waterfall | replace the renderer                    |
| `html:transform`     | waterfall | edit rendered HTML                      |
| `html:head`          | collect   | inject `<head>` markup                  |
| `html:attrs`         | merge     | set `<html>` attributes                 |
| `body:prepend`       | collect   | banners right after `<body>`            |
| `slot:fill`          | collect   | fill a named theme slot                 |

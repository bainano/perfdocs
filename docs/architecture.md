# PerfDocs Architecture

The map of the system. For _why_, see the [ADRs](adr/).

## Core mental model

PerfDocs separates the three things that change independently:

```
                 ┌──────────────────────── perfdocs.config.ts ───────────────────────┐
                 │  site (structure)   theme (appearance)   plugins (behavior)  user  │
                 └───────────────┬───────────────┬───────────────────┬───────────────┘
                                 │               │                   │
   docs/*.md  ──► discover ──► markdown ──► theme.render ──► static HTML (self-contained)
```

**Input → output pipeline** (the only place hooks fire):

```
load+resolve config
   └─► instantiate plugins (each registers hooks)
        └─► emit build:start
             └─► for each content file:
                  split frontmatter
                  └─► waterfall  markdown:transform   (raw md)
                       render Markdown → HTML
                       waterfall  html:transform       (body)
                       collect    html:head            (head snippets)
                       collect    body:prepend
                       merge      html:attrs           (<html> attributes)
                       └─► theme.render(RenderContext) → full document
                            └─► write outDir/<route>/index.html
```

## Packages (shards)

| Package                   | Responsibility                                                                                                          | Depends on                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `@perfdocs/core`          | config model + defaults, markdown→HTML, `HookRegistry`, `build()` orchestrator, `ThemeModule`/`RenderContext` contracts | `marked`                     |
| `@perfdocs/theme-default` | a `ThemeModule`: token-driven `theme.css` + document `render(ctx)`                                                      | `core` (types/contract only) |
| `@perfdocs/cli`           | `dev` / `build` / `preview`, static file server, fs-watch live reload                                                   | `core`, `theme-default`      |

Later shards: `types` (public API), `create`, `plugin-*`. See [ADR-0003](adr/0003-monorepo-sharding.md).

## Key contracts (source of truth: `packages/core/src/types.ts`)

- **`PerfDocsConfig` / `ResolvedConfig`** — the declarative surface.
- **`Plugin` + `HookRegistrar`** — the imperative surface; `HookMap` defines every seam and its
  composition mode.
- **`ThemeModule` + `RenderContext`** — the appearance surface. A theme receives everything it needs
  as data; it can't reach into the engine.

## Invariants we protect

1. **The engine never knows a specific theme.** It calls `theme.css()` / `theme.render()`. Swapping
   themes is a config change.
2. **No functionality requires editing core.** If a feature can't be built as a plugin, that is a
   hook-coverage bug to fix by _adding a hook_, not by special-casing.
3. **Config is serializable; plugins are isolated.** `core` imports neither `cli` nor any plugin.
4. **Output is static and self-contained** by default (single inlined `<style>`), for portability
   and speed.

## Where each stage lands

- **Stage 1 (now):** this skeleton, runnable, with the hook system and token theming real.
- **Stage 2:** swap `marked` internals for unified/remark (AST plugins), MDX, config validation,
  proper dev-server/HMR, richer routing/nav, frontmatter schema, i18n scaffolding.
- **Stage 3:** content collections, theme slots, `@perfdocs/types` extraction, example gallery.
- **Stage 4:** search, containers/callouts, tabs, diagrams, SEO/RSS/sitemap, analytics.
- **Stage 5:** `create-perfect-docs` scaffolder, CLI polish.
- **Stage 6:** tests, CI, Changesets, dogfooded docs site, GitHub-ready polish.

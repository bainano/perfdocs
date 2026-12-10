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
load+resolve config  (defaults → optional valibot validation)
   └─► instantiate plugins (config.plugins + CLI dev plugin; each registers hooks)
        └─► emit build:start
             └─► phase A: discover → split+validate frontmatter (skip `draft`) → route/locale/title/order
                  └─► derive per-locale navigation (auto | frontmatter | config)
             └─► phase B: for each page:
                  waterfall  markdown:transform   (raw md)
                  waterfall  markdown:render        (plugin may fully replace the renderer)
                     └─► fallback: built-in marked render
                  waterfall  html:transform         (body)
                  collect    html:head              (head snippets)
                  collect    body:prepend
                  merge      html:attrs             (<html> attributes; per-page layout)
                  collect    slot:fill × STANDARD_SLOTS → RenderContext.slots
                  └─► theme.render(RenderContext) → full document
                       └─► write outDir/<route>/index.html
             └─► emit build:end  (side effects: sitemap.xml, RSS, search index…)
```

The active theme is `config.themeModule ?? cliInjectedDefault` — a site can replace the whole
theme from config (see `examples/custom-theme`).

## Packages (shards)

| Package                   | Responsibility                                                                                                | Depends on                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `@perfdocs/types`         | dependency-free public contracts (config, `HookMap`, `ThemeModule`, `RenderContext`)                          | — (nothing)                 |
| `@perfdocs/core`          | config model + defaults, markdown→HTML, `HookRegistry`, `build()` orchestrator, theme/routing/i18n            | `@perfdocs/types`, `marked` |
| `@perfdocs/plugin-mdx`    | unified/remark/rehype pipeline: GFM, `:::` containers, heading anchors/slug → delivered via `markdown:render` | `@perfdocs/core` (types)    |
| `@perfdocs/theme-default` | a `ThemeModule`: token-driven `theme.css` + document `render(ctx)`                                            | `@perfdocs/core` (contract) |
| `@perfdocs/cli`           | `dev` / `build` / `preview`, static server, fs-watch + hand-rolled WebSocket live reload                      | `core`, `theme-default`     |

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

- **Stage 1:** skeleton, hook system, token theming, CLI, example — done, pushed.
- **Stage 2 (mostly done):** `@perfdocs/plugin-mdx` (unified/remark/rehype AST, GFM, containers,
  anchors) delivered through the new `markdown:render` hook; `@perfdocs/types` extracted;
  per-locale routing + nav ordering (auto/frontmatter/config); i18n scaffold; live-reload dev
  server via a hand-rolled WebSocket; config-level `themeModule`; `build:end` hook. Remaining:
  valibot config validation.
- **Stage 3:** content collections (frontmatter schema), theme slots, `@perfdocs/types`-only deps
  audit, packaged theme gallery, compiled CLI bin for npm installs.
- **Stage 4:** local full-text search, tabs, diagrams, RSS/sitemap plugins, analytics, asset
  externalization + CSP.
- **Stage 5:** `create-perfect-docs` scaffolder, CLI polish.
- **Stage 6:** Vitest/Playwright, CI, Changesets, dogfooded docs site, GitHub-ready polish.

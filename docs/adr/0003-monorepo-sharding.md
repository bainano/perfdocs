# 0003 — Sharded pnpm monorepo

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

The brief demands "分片、分片、再分片" (sharding, again and again) and an extensible, open-source
system where users add themes/plugins **without touching core**. A single package cannot express
that: everything would live in one module and every extension would mean editing the engine.

## Decision

A **pnpm-workspaces monorepo** in which every capability is its own independently versioned,
publishable package. This is the architectural backbone, not an afterthought.

Target shard map (✅ exists now, ⧗ planned):

```
packages/
  ✅ core/            engine: config model, markdown pipeline, hooks, build
  ✅ theme-default/   swappable token-driven theme (a plugin-consumer of core, not a special case)
  ✅ cli/             dev / build / preview (thin wrapper over core)
  ⧗ types/            shared public types, extracted from core (Stage 2)
  ⧗ create/           `create-perfect-docs` scaffolder (Stage 5)
  ⧗ plugin-search/    local full-text search (Stage 4)
  ⧗ plugin-content/   content collections / frontmatter schema (Stage 3)
  ⧗ plugin-seo/       sitemap, RSS, meta (Stage 4)
  ⧗ plugin-mdx/       MDX/remark pipeline (Stage 2)
examples/            runnable sites that ARE the docs for features
docs/adr/            the decision knowledge base
```

Key rules:

- **Themes are ordinary package consumers** of the `ThemeModule` contract. `theme-default` proves
  a theme needs no privileged access. If it ever does, that's an engine bug.
- **No phantom deps.** `auto-install-peers=false`, `.npmrc` strict; each package declares exactly
  what it imports.
- **Dependency direction:** `types` ← `core` ← `theme-*`/`plugin-*` ← `cli`/`create` ← `examples`.
  Never upward.

## Consequences

- (+) Independent versioning/publishing; users opt into features by installing a shard.
- (+) Enforces clean boundaries → the extension story is real, not marketing.
- (+) Scales to many contributors with per-package ownership (CODEOWNERS in Stage 6).
- (–) More `package.json` boilerplate and coordination; mitigated by shared
  `tsconfig.base.json`, workspace protocol, and (Stage 6) Turborepo for task caching.

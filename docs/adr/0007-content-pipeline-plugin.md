# 0007 — Content pipeline is a pluggable renderer (remark/rehype)

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

Stage 1 rendered Markdown with `marked` in core. Stage 2 needs a real AST so features
(containers/callouts, code groups, embeds, MDX/JSX, search indices) can transform the tree —
not regex over strings. But [ADR-0002](0002-tech-stack.md) promised the swap would be invisible,
and [ADR-0003](0003-monorepo-sharding.md) demands the core stay dependency-light and that
features live in shards.

## Decision

1. Add a **new hook** `markdown:render` (waterfall, seed `''`) to `HookMap`. When a plugin returns
   HTML, the engine uses it and skips the built-in renderer; otherwise it falls back to `marked`.
2. Ship `@perfdocs/plugin-mdx`: a `unified → remark-parse → remark-gfm → remark-directive →
remark-rehype → rehype-slug → rehypeStringify` pipeline, exposing container syntax
   (`::: tip …`) and heading anchors. It is a **normal plugin** — the core does not depend on
   unified/remark.
3. Keep the `renderMarkdown(raw, cfg)` helper (the `marked` path) as the zero-dependency default,
   so `perfdocs dev` still runs with nothing installed beyond core.

This makes "the entire renderer is replaceable by a plugin" literally true, which is the strongest
possible expression of the non-invasive extension promise.

## Consequences

- (+) Core gains no heavy deps; users opt into the AST pipeline by adding one plugin.
- (+) Stage 4 features (tabs, embeds, code groups, search) become remark/rehype plugins, not core edits.
- (+) Backward compatible: configs without `mdx()` behave exactly as Stage 1.
- (–) Two render paths must both keep heading-id/anchor conventions so the core TOC regex works
  (both emit `id="…"` on h2/h3). Verified by the example fixture.
- (–) `@perfdocs/plugin-mdx` adds the `unified` dependency subtree to sites that use it. Isolated to
  that shard, never `core`.

## Alternatives rejected

- Move `marked` out of core entirely → would break the zero-install dev path.
- Make remark a core dependency → violates ADR-0003 dependency discipline for the default install.

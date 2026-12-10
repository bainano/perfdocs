# 0010 — Typed frontmatter (content collections) + theme slots

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

Two extension gaps surfaced after Stage 2:

1. Frontmatter was free-form `Record<string, unknown>` — no type safety, and a value like
   `order: abc` or `draft: true`/`"true"` silently misbehaved. "Content collections" (a term users
   search for) means _validated, typed page metadata that drives the build_.
2. Custom chrome (skip-links, feedback widgets, banners) required theme edits, contradicting the
   "extend without touching core/theme" invariant. `html:head`/`body:prepend` are too blunt — they
   don't target _regions_.

## Decision

### Frontmatter schema

- `packages/core/src/frontmatter.ts` validates the `--- block` with a valibot `looseObject`:
  known keys are type-checked (`title`, `order: number`, `draft: boolean`, `layout`, `tags: string[]`, …),
  **unknown keys are preserved** so plugins can read author-defined data from `page.frontmatter`.
- `splitFrontmatter` now **coerces YAML-ish scalars** (true/false/yes/no → boolean, numeric →
  number, `[a, b]` → array, quoted → string) so typed fields match real types, not `"2"`.
- `draft: true` removes the page from rendering, output, and navigation.

### Theme slots

- New `slot:fill` hook (collect), payload `{ page, slot }`. The engine resolves a fixed set of
  **standard slots** (`STANDARD_SLOTS`: `header:start/end`, `sidebar:start/end`, `content:start/end`,
  `footer:start/end`, `body:start/end`) per page into `RenderContext.slots`.
- Themes render those regions; plugins fill them by returning markup for the slots they care about
  (`void` otherwise). A theme may ignore slots; a site gets widgets without editing the theme.

## Consequences

- (+) `perfdocs dev` now fails loudly (with file + key path) on malformed frontmatter.
- (+) Per-page `layout:` override works through the same token/attribute path as site layout.
- (+) Slots are a stable, documented region vocabulary; adding a region is additive.
- (–) Frontmatter coercion covers common YAML scalars, not the full YAML spec (nested maps, block
  scalars). Tracked for Stage 3 follow-up: a real YAML parser (still no core dep creep — it lives
  in `@perfdocs/plugin-mdx` or a small `yaml` util) if authors need it.
- (–) Slot names are a fixed standard set for now; dynamic theme-defined slots deferred to Stage 4.

## Verified

`examples/basic` skips a `draft: true` page (5 pages, not 6) and orders the zh set by `order: 2`;
`examples/plugin-authoring` injects a `header:start` skip-link and a `content:end` feedback widget
purely via `slot:fill`.

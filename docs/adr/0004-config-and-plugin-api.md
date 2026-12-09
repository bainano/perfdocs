# 0004 — Config = data, plugins = hooks

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

The project needs two very different kinds of customization and must avoid the classic trap of
one mega-plugin API. Users want to (a) describe _what_ their site is (declarative) and (b) change
_how_ it behaves (imperative) — all without forking.

## Decision

Split the surface into **exactly three orthogonal axes**:

1. **Config (plain data)** — `perfdocs.config.ts`: `site`, `theme`, `markdown`, `build`, `user`.
   Serializable, type-checked, documented. This answers ~90% of customization needs and keeps the
   engine free of control-flow branching.
2. **Plugins (hooks)** — a typed `HookMap` with **fixed composition semantics**:
   - `waterfall`: handler's non-`void` return replaces the carried value (edits chain in plugin order).
   - `collect`: results accumulate as ordered strings (e.g. `<head>` snippets).
   - `merge`: returned records shallow-merge, later wins (e.g. `<html>` attrs).
     Hooks fire at the pipeline seams only: `build:start`, `markdown:transform`, `html:transform`,
     `html:head`, `html:attrs`, `body:prepend`.
3. **`user` bag** — a typed escape hatch (`config.user`) so a site can pass bespoke data to its own
   plugins without us inventing a core field for every use case.

Adding a hook is **purely additive**: extend `HookMap` + call `run()` at a new seam. Existing
plugins never break, which is what "richer and richer features, core untouched" requires.

## Consequences

- (+) Declarative-first → easy; imperative hooks → powerful; `user` bag → we never say "not supported,
  edit core".
- (+) A small, stable hook surface is documentable and testable (order + semantics tests, Stage 6).
- (–) Too many hooks would bloat the API; kept deliberately narrow and grown only via ADR.

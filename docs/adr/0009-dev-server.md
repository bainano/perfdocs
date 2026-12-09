# 0009 — Dev server: hand-rolled watch + WebSocket (no bundler)

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

Stage 1's `dev` did a full rebuild on every change and reloaded only manually. We want
instant feedback while staying faithful to the project's identity: **lightweight, zero-config,
no heavyweight framework**. Pulling in Vite would deliver HMR but (a) add a large, opinionated
dependency, and (b) duplicate concerns the engine already owns (routing, theming, plugin hooks),
creating two build systems in tension.

## Decision

Keep the dev experience inside `@perfdocs/cli` with **no new dependencies**:

1. **File watcher:** `node:fs` recursive watch on `srcDir` + the config file, debounced (~60 ms),
   filtered to content extensions and config.
2. **Rebuild:** reuse the same `build()` pipeline; for speed, rebuild the changed page(s) when
   possible and fall back to a full build when shared inputs change (config, theme, CSS, nav).
3. **Static server:** the existing `node:http` server already serves `outDir`.
4. **Live reload via WebSocket:** a **minimal RFC 6455 server** (handshake + single text frame)
   injected into each page. On rebuild the server broadcasts `reload` (or `nav` when the route set
   changed); the client reloads. A small runtime overlay surfaces build errors without killing the
   page.

The WS is intentionally tiny (handshake with `Sec-WebSocket-Accept`, unmasked server→client text
frames, no extensions) — enough for `reload`/`patch` messages, not a general transport.

## Consequences

- (+) Zero extra deps; dev and prod share one pipeline → "works in dev == works when built".
- (+) Stays consistent with the lightweight, framework-agnostic identity.
- (–) HMR granularity is page-reload (with scroll restoration), not module-level hot swap.
  Acceptable for authoring docs; state-preserving HMR can be revisited only if a real need arises.
- (–) A bespoke WS must be kept correct (fragmentation, close handshake). Scoped: we only send
  short unfragmented text frames, and guard the read loop.

## Alternatives rejected

- **Vite / esbuild service** — heavy; two build pipelines; against the core thesis.
- **SSE (EventSource)** — simpler than WS but one-directional and no easy future for bidirectional
  messages (e.g. authoring tools); WS chosen for headroom.
- **Polling** — simplest, but higher latency and chatty; rejected for UX.

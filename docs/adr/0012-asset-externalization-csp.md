# 0012. Asset externalization + CSP

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Stage 1 chose **fully inlined CSS** — a built site is a set of self-contained HTML files with zero
asset requests, which is ideal for "lightweight" and for dropping onto any host (or `file://`).
But inline `<style>` forces a CSP to allow `style-src 'unsafe-inline'`, which defeats much of the
point of CSP for sites that need a hard security posture.

## Decision

Add two declarative `build` options; keep inlining as the default so existing behavior is unchanged:

- **`build.inlineAssets` (default `true`)** — when `false`, the engine writes the composed
  stylesheet **once** to `dist/assets/perfdocs.css` and exposes `ctx.assets.cssHref`. Themes render
  `<link rel="stylesheet">` when `cssHref` is present, otherwise they inline `<style>` (the fallback
  is mandatory so third-party themes keep working).
- **`build.csp`** — when set, the engine emits a `<meta http-equiv="Content-Security-Policy">` into
  every page.

## Consequences

- A strict, style-safe CSP becomes reachable: `inlineAssets:false` + a CSP that drops
  `unsafe-inline` for styles.
- **Honest limitation:** the theme's scheme bootstrap and plugins that inject inline `<style>`/
  `<script>` (search/tabs/analytics) still require `unsafe-inline` until those snippets are
  themselves externalized or nonced. We expose the _mechanism_ now (asset files + CSP); full
  no-unsafe-inline is tracked for Stage 5 (hash/nonce emission at write time).
- Themes must treat `ctx.assets` as optional — no breakage for themes that ignore it (verified against
  both `theme-default` and `theme-minimal`).

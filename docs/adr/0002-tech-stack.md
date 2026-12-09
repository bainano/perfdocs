# 0002 — Technology stack

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

Goals: **simple & lightweight**, **high customization**, **feature-rich**, **extensible**,
open-source and GitHub-ready. The stack must let users run the tool with minimal ceremony while
keeping a serious, typed, plugin-friendly architecture underneath.

## Decision

- **Language: TypeScript (ESM).** A doc tool is consumed by front-end-savvy teams; typed config +
  plugin APIs are core to the extensibility promise.
- **Runtime: Node 22.6+ / 24.** We exploit **native TypeScript type-stripping** so `perfdocs dev`
  runs `.ts` config and packages **with zero build step** — maximal "easy to use". A compiled,
  published bin is added later for npm installs; the command surface is the contract.
- **Content: Markdown first (`marked`), unified/remark + MDX in Stage 2.** We start with a robust
  parser behind a narrow, stable function boundary, then swap internals to the
  `unified → mdast → rehype → hast` AST pipeline so plugins can transform the _tree_. The public
  signature never changes, so this migration is invisible to users.
- **Theme/UI: framework-agnostic HTML + CSS custom properties.** The engine emits static HTML and
  inlines a token-driven stylesheet. No heavy SPA runtime in the output — keeps generated sites
  light and portable. (If interactive islands are needed, they attach via plugins, not core.)
- **Tooling: pnpm workspaces, tsc for typecheck, ESLint + Prettier, Vitest/Playwright (Stage 6),
  Changesets for release (Stage 6).**
- **Dependency discipline:** `@perfdocs/core` stays dependency-light; every new runtime dep needs
  an ADR.

## Consequences

- (+) Best-in-class DX (typed, instant start) with a small, auditable core.
- (+) Static output is fast, SEO-friendly, hostable anywhere (GitHub Pages/Netlify/…).
- (–) Node ≥ 22.6 floor excludes older toolchains; documented in `engines`.
- (–) Type-stripping has limits (no `enum`/`namespace`/parameter properties); `erasableSyntaxOnly`
  is enabled in `tsconfig.base.json` to catch violations early.

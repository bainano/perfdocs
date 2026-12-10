# PerfDocs

> A lightweight, highly customizable, **extensible** open-source tool for generating
> professional documentation sites — so you never rebuild docs plumbing for every product.

<p>
  <a href="https://github.com/bainano/perfdocs/actions/workflows/ci.yml"><img src="https://github.com/bainano/perfdocs/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.nodejs.org"><img src="https://img.shields.io/badge/node-%E2%89%A522.6-brightgreen" alt="Node"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License"></a>
  <a href="https://github.com/bainano/perfdocs"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen" alt="PRs welcome"></a>
</p>

⚠️ **Status: pre-1.0 (Stages 1–6 built; first npm release pending).** Everything below is runnable
and covered by Vitest + CI (Node 22 & 24): the sharded monorepo and a publishable build
(`tsc -b` → `dist` + `.d.ts`), a fully pluggable Markdown→HTML pipeline
(`@perfdocs/plugin-mdx`), token-driven themes with config-level replacement, a hook-based plugin
system, the first-party plugin suite (SEO / RSS / search / tabs / analytics), i18n, a live-reload
CLI with `init`/`add`/`schema`, strict-CSP asset externalization, an example gallery, and this
tool's **own dogfooded docs site** (deployed to GitHub Pages). See [Roadmap](#roadmap).

---

## The idea in one paragraph

Point PerfDocs at a folder of Markdown and get a fast, self-contained, good-looking docs
site. Unlike tools that force one house style, everything about the output — colors, layout,
typography, structure — is **configuration, not code**, and anything that can't be expressed
as configuration is reachable through a **plugin hook** without forking the source. That is the
whole thesis: _richer and richer features, with the core staying small and untouched._

## Quickstart

```bash
pnpm install
pnpm --filter basic-example run dev     # http://localhost:4173
pnpm --filter basic-example run build   # static HTML → examples/basic/dist
```

Node **22.6+ / 24+** is required (the CLI runs TypeScript directly via native type stripping —
there is no build step to get started).

## Try it in 30 seconds

````md
# My Product

Docs are just Markdown. Set a color in `perfdocs.config.ts`:

```ts
export default defineConfig({ theme: { tokens: { '--pd-brand': '#ff5c8a' } } });
```
````

```

...and it becomes a routed, themed, navigable page. [Full example →](examples/basic)

## What makes it different

- **Design tokens as the primary API.** Re-skin everything by overriding CSS variables; no CSS
  surgery, no fighting specificity.
- **Non-invasive extension.** A documented hook surface (`markdown:transform`, `html:head`,
  `html:attrs`, …) lets plugins add features *without editing core* — enforced by types.
- **Sharded from day one.** Each capability is its own package so themes, plugins and the
  engine evolve and publish independently.
- **Dogfooded docs.** The tool's own site (wiki + knowledge base) is built by the tool.

## Architecture (high level)

```

Markdown ─▶ config ─▶ plugin hooks ─▶ theme.render() ─▶ static HTML
(data) (behavior) (appearance)

````

Three orthogonal axes, all user-controllable:

| Axis | You change it via | Lives in |
| ---------- | ------------------------- | -------------------------------- |
| Appearance | `theme.*` | `@perfdocs/theme-*` packages |
| Behavior | `plugins[]` | `@perfdocs/plugin-*` packages |
| Structure | file tree + `site.*` | your docs folder + `@perfdocs/core` |

See [ADR-0004](docs/adr/0004-config-and-plugin-api.md) for why these three and no more.

## Repository layout (the sharding)

```text
packages/
  core/            # engine: config, markdown pipeline, hooks, build orchestration
  types/           # dependency-free public contracts (split from core, Stage 2)
  theme-default/   # swappable, token-driven default theme (an ordinary ThemeModule)
  theme-minimal/   # a second, packaged theme — proves themes are publishable shards (Stage 3)
  plugin-mdx/      # unified/remark/rehype content pipeline, delivered as a plugin
  plugin-seo/      # canonical + Open Graph + Twitter, sitemap.xml, robots.txt (build:end)
  plugin-rss/      # RSS 2.0 feed.xml from the content collection (build:end)
  plugin-search/   # dependency-free local full-text search: static index + slot-injected UI
  plugin-tabs/     # :::tabs / :::tab groups → accessible interactive tabs (markdown:transform)
  plugin-analytics/# non-blocking analytics snippet via the body:end slot
  cli/             # dev / build / preview commands, live-reload server
examples/
  basic/           # tokens + user-CSS + plugins; i18n scaffold; typed frontmatter; draft skip
  custom-theme/    # consumes @perfdocs/theme-minimal via config (no core edits)
  plugin-authoring/# every hook exercised, incl. theme slots + build:end sitemap emission
  first-party/     # the full plugin suite wired together + asset externalization + CSP
  blog/            # a real blog from content collections (dated posts → RSS/ordering, draft skip)
docs/
  adr/             # Architecture Decision Records (the "why") — 0001…0013
  architecture.md  # the map of the system
scripts/           # repo tooling (clean, audit-deps)
```

The **shard map and rationale** are in [ADR-0003](docs/adr/0003-monorepo-sharding.md). Each
package is independently versioned and publishable.

## Documentation & knowledge base

- [Architecture](docs/architecture.md)
- [Architecture Decision Records](docs/adr/)
- [Contributing & development conventions](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

## Roadmap

- **Stage 1 — Foundations** ✅: governance, core pipeline, default theme, CLI, example, ADRs, pushed to GitHub.
- **Stage 2 — Engine** ✅: `markdown:render` pluggable renderer + `@perfdocs/plugin-mdx` (remark/rehype, GFM, containers); `@perfdocs/types` shard; nav ordering (auto/frontmatter/config); i18n scaffold; live-reload dev server (hand-rolled WS); `themeModule` + `build:end` hooks; valibot config validation.
- **Stage 3 — Extension** ✅: typed frontmatter / content collections (`draft` skip, per-page layout) + `slot:fill` theme regions + `@perfdocs/theme-minimal` packaged theme + dependency-direction audit (`pnpm audit-deps`) shipped.
- **Stage 4 — Features** ✅: five first-party plugins (`plugin-seo`, `plugin-rss`, `plugin-search`, `plugin-tabs`, `plugin-analytics`) + **asset externalization & CSP** (`build.inlineAssets`, `build.csp`) — all via hooks, zero core edits; each covered by Vitest fixtures and wired into the `examples/first-party` site. Diagrams (mermaid) deferred to a dependency review.
- **Stage 5 — Authoring DX** ✅: `perfdocs init` scaffold, `add`/`schema` commands + polished `--help`/version, hand-authored config JSON Schema for editor autocomplete, and **strict CSP via write-time asset extraction** (inline `<style>`/`<script>` → hashed files, `unsafe-inline` eliminated); `examples/blog` regression fixture.
- **Stage 6 — Quality & release** ✅: publishable build (`tsc -b` → `dist` + `.d.ts`, `publishConfig`, CLI reads its version), Playwright e2e (non-blocking CI job), a11y + size budget gate (`pnpm budget`), Changesets release wiring (initial `0.1.0` changeset, npm provenance), and the dogfooded `docs-site` deployed to GitHub Pages.

## License

[MIT](LICENSE). PerfDocs is free to use, modify and redistribute; attribution is the only
condition. PRs welcome — read [CONTRIBUTING.md](CONTRIBUTING.md) first.
````

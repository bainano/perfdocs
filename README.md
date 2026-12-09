# PerfDocs

> A lightweight, highly customizable, **extensible** open-source tool for generating
> professional documentation sites — so you never rebuild docs plumbing for every product.

⚠️ **Status: pre-alpha (Stage 1).** The sharded monorepo, core build pipeline, token-driven
default theme, plugin hook system, CLI and this example site are all runnable today. Search,
MDX, scaffolding and release tooling land in later stages — see [Roadmap](#roadmap).

---

## The idea in one paragraph

Point PerfDocs at a folder of Markdown and get a fast, self-contained, good-looking docs
site. Unlike tools that force one house style, everything about the output — colors, layout,
typography, structure — is **configuration, not code**, and anything that can't be expressed
as configuration is reachable through a **plugin hook** without forking the source. That is the
whole thesis: *richer and richer features, with the core staying small and untouched.*

## Quickstart

```bash
pnpm install
pnpm --filter basic-example run dev     # http://localhost:4173
pnpm --filter basic-example run build   # static HTML → examples/basic/dist
```

Node **22.6+ / 24+** is required (the CLI runs TypeScript directly via native type stripping —
there is no build step to get started).

## Try it in 30 seconds

```md
# My Product

Docs are just Markdown. Set a color in `perfdocs.config.ts`:

```ts
export default defineConfig({ theme: { tokens: { '--pd-brand': '#ff5c8a' } } });
```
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
Markdown  ─▶  config  ─▶  plugin hooks  ─▶  theme.render()  ─▶  static HTML
              (data)      (behavior)        (appearance)
```

Three orthogonal axes, all user-controllable:

| Axis | You change it via | Lives in |
| ---------- | ------------------------- | -------------------------------- |
| Appearance | `theme.*` | `@perfdocs/theme-*` packages |
| Behavior | `plugins[]` | `@perfdocs/plugin-*` packages |
| Structure | file tree + `site.*` | your docs folder + `@perfdocs/core` |

See [ADR-0004](docs/adr/0004-config-and-plugin-api.md) for why these three and no more.

## Repository layout (the sharding)

```
packages/
  core/            # engine: config model, markdown pipeline, hooks, build
  theme-default/   # swappable token-driven default theme
  cli/             # dev / build / preview commands
  types/           # (Stage 2) shared public types, split from core
  plugin-*/        # (Stage 3+) first-party plugins
examples/
  basic/           # runnable example that proves the extension story
docs/
  adr/             # Architecture Decision Records (the "why")
  architecture.md  # the map of the system
scripts/           # repo tooling
```

The **shard map and rationale** are in [ADR-0003](docs/adr/0003-monorepo-sharding.md). Each
package is independently versioned and publishable.

## Documentation & knowledge base

- [Architecture](docs/architecture.md)
- [Architecture Decision Records](docs/adr/)
- [Contributing & development conventions](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

## Roadmap

- **Stage 1 — Foundations (this commit)**: governance, core pipeline, default theme, CLI, example.
- **Stage 2 — Engine**: `unified`/remark AST pipeline, MDX, config validation, dev-server HMR, routing/nav, i18n scaffolding.
- **Stage 3 — Extension**: full plugin API, theme slots, content collections, `@perfdocs/types`.
- **Stage 4 — Features**: local full-text search, tabs, callouts/containers, diagrams, SEO, RSS, analytics.
- **Stage 5 — Authoring DX**: `create-perfect-docs`, CLI polish, example gallery.
- **Stage 6 — Quality & release**: Vitest + Playwright, GitHub Actions, Changesets, dogfood docs site, GitHub-ready.

## License

[MIT](LICENSE). PerfDocs is free to use, modify and redistribute; attribution is the only
condition. PRs welcome — read [CONTRIBUTING.md](CONTRIBUTING.md) first.

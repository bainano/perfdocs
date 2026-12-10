---
'@perfdocs/core': minor
'@perfdocs/types': minor
'@perfdocs/cli': minor
'@perfdocs/theme-default': minor
'@perfdocs/theme-minimal': minor
'@perfdocs/plugin-mdx': minor
'@perfdocs/plugin-seo': minor
'@perfdocs/plugin-rss': minor
'@perfdocs/plugin-search': minor
'@perfdocs/plugin-tabs': minor
'@perfdocs/plugin-analytics': minor
---

Initial pre-1.0 release of the PerfDocs documentation toolchain:

- Sharded pnpm monorepo with a dependency-direction invariant enforced in CI.
- Pluggable content pipeline (`@perfdocs/plugin-mdx` on unified/remark/rehype) behind a `markdown:render` hook; the core carries zero unified dependencies.
- Token-driven, swappable themes (`theme-default`, `theme-minimal`) and a `slot:fill` theming surface.
- Hook-based first-party plugins: SEO (canonical/OG/sitemap/robots), RSS, dependency-free local search, `:::tabs`, analytics.
- Typed frontmatter / content collections, i18n scaffold, pretty URLs, live-reload dev server.
- Publishable build via `tsc -b` (dist + `.d.ts` + `rewriteRelativeImportExtensions`), strict-CSP asset externalization.
- CLI with `init` / `build` / `dev` / `preview` / `add` / `schema` / `version`.

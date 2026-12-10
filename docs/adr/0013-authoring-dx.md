# 0013. Authoring DX: init, command surface, JSON schema, strict CSP

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The engine is capable but a newcomer still has to hand-write a config and learn every option. To be
"easy to use first, extensible underneath" we need on-ramps (scaffolding, discoverable commands,
editor validation) and we must close the Stage-4 CSP gap honestly (the built pages still carried
inline styles/scripts that forced `'unsafe-inline'`).

## Decision

- **`perfdocs init [dir]`** scaffolds `perfdocs.config.ts` + `docs/index.md` + `.gitignore`.
  Non-destructive: refuses to overwrite an existing config unless `--force`. The generated config is
  heavily commented so it doubles as documentation.
- **Command surface** extended with `add <plugin>` (prints the exact install/import/wire steps for the
  six first-party plugins — non-destructive by choice, not a fragile TS-AST rewrite) and
  `schema [--out|--stdout]` (writes the editor JSON Schema). `version` now reports the real version;
  `--help` documents every command/flag and exit-code contract.
- **Config JSON Schema** is hand-authored in `@perfdocs/core` (`json-schema.ts`) mirroring the valibot
  gate, with `additionalProperties:false` (typo highlighting) and descriptions. Deliberately not
  generated from valibot — avoids a `@valibot/to-json-schema` dependency and allows editor-only
  affordances. It is a contract artifact, kept in sync by a Vitest test.
- **Strict CSP via write-time extraction**: when `build.inlineAssets:false`, the engine scans each
  rendered page and replaces every inline `<style>` and inline `<script>` (no `src`) with a
  content-hash-named file under `assets/`, linked by URL. Result: the document contains no inline
  styles or scripts, so a real CSP can drop `style-src/script-src 'unsafe-inline'` entirely.

## Consequences

- The "no core edits" promise extends to security posture: a hardened CSP is a config flag, not a theme fork.
- Themes must treat `ctx.assets` as optional (already enforced); the extraction is renderer-agnostic
  because it runs on the final HTML.
- **Tradeoff:** hashing content means a one-character change to an inline snippet changes the asset
  filename (cache-busting by content) — desirable for release sites, slightly more churn in dev.
  Dev mode keeps `inlineAssets:true` (default), so live-reload is unaffected.
- `examples/blog` exercises the whole story as a regression fixture (dated posts → RSS/ordering, a
  `draft` post → skipped).

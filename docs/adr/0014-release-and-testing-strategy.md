# 0014. Release & testing strategy (Changesets, e2e, budgets)

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Stages 1–6 produce a publishable monorepo. We need (a) a disciplined way to version and CHANGELOG
11 interdependent packages, (b) confidence the _served_ site behaves (not just the emitted HTML),
and (c) a guardrail so quality bars from ADR-0006 aren't aspirational.

## Decision

- **Versioning/CHANGELOG: Changesets.** Packages are the units of release; the root is private.
  Each user-visible change carries a `.changeset/*.md`. `release.yml` (manual dispatch) runs the
  Changesets GitHub Action to open a Version PR and publish to npm with **provenance** once an
  `NPM_TOKEN` is configured. An `initial-release.md` changeset (minor across all packages) seeds
  the first `0.1.0`. `pnpm changeset status` is run on a clean git checkout (CI) — it needs a real
  branch divergence.
- **Two-layer testing:**
  - **Vitest** (blocking) — fast unit + integration asserting on generated output (`build()` fixtures).
  - **Playwright e2e** (chromium, **non-blocking to start**) — runs `perfdocs build` + `preview` via
    `webServer` and drives the real site: search index fetch, tab switching, scheme toggle, and
    strict-CSP (no inline `<style>`, CSP `<meta>` present). `continue-on-error:true` until trusted,
    then flipped to blocking. (Not executed in this dev sandbox due to headless-browser launch
    limits; authored correct-by-construction against verified dist output and wired into CI.)
- **Budgets as a gate:** `scripts/budget.mjs` (`pnpm budget`) enforces per-page size and basic
  a11y/robustness invariants on built dists — single `<h1>`, `lang`, viewport, `<img alt>`, no inline
  `on*` handlers, total size cap. Fails CI on violation.
- **Publishable build (ADR-0013/0014):** `tsc -b` with project references + `rewriteRelativeImportExtensions`
  emits `dist/*.js` + `.d.ts`; `publishConfig.exports`/`bin` point consumers at `dist` while dev keeps
  `src` (zero-build). The CLI reads its version from `package.json` at runtime.

## Consequences

- The repo is npm-publish-ready the moment the secret is added; versioning is automated and auditable.
- Green CI now means: lockfile reproducible, types strict, unit/integration pass, budgets pass, all
  sites build; e2e runs informational-first, then becomes a gate.
- Honest gap: e2e is not yet a merge blocker; track its stabilization and flip the flag.

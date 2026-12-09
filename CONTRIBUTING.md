# Contributing to PerfDocs

Thanks for helping. This file defines **how we build** so anyone can contribute predictably.
Read [ADR-0006](docs/adr/0006-dev-conventions.md) for the reasoning behind these rules.

## Getting set up

```bash
git clone <your-fork>
cd perfdocs
pnpm install                 # pnpm is required (see packageManager in package.json)
pnpm --filter basic-example run dev
```

Required: Node ≥ 22.6, pnpm ≥ 9. Run `corepack enable` to get the pinned pnpm.

## Development workflow

1. **Branch from `main`.** Name branches `type/scope-summary`, e.g. `feat/plugin-api`,
   `fix/cli-watch`, `docs/adr-0007`.
2. **Commit with Conventional Commits.** `<type>(<scope>): <subject>` —
   `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `build`, `ci`, `chore`. Scope = package
   or area (`core`, `cli`, `theme-default`, `docs`...).
3. **Keep one concern per PR.** PerfDocs is deliberately sharded; make the diff land in the
   right shard.
4. **Open a PR** against `main` using the template. Link related ADRs/issues.
5. **CI must be green** (format, lint, typecheck, tests) before review is requested.
6. **Changesets required** for anything that changes published package behavior.

## Code style (enforced by tooling, not arguments)

- **TypeScript strict**, `noUncheckedIndexedAccess` on. Prefer explicit public types.
- **Prettier** owns formatting — don't hand-format, run `pnpm format`. Prettier config is
  committed; style debates are settled by it.
- **ESLint** catches correctness; new rules land with a migration note.
- **ESM everywhere** (`"type": "module"`). Node built-ins are `node:`-prefixed.
- **No runtime dependency in `core` without an ADR.** The engine stays small on purpose.
- **Public API = a documented type.** If it's exported from `@perfdocs/core`, it needs a doc
  comment and appears in the reference docs.

## Testing

- Unit tests with **Vitest** (added in Stage 6 tooling, but start new logic test-first).
- **Fixture-driven**: a test builds a tiny docs folder and asserts emitted HTML — this is the
  highest-value test type for a generator.
- **Visual/regression** for themes with Playwright screenshots.
- Every new plugin hook gets a "does it compose" test (order + waterfall/collect semantics).

## Documentation is a deliverable (docs-as-code)

This project exists to document things, so we hold our own docs to a high bar:

- **Every package** has a `README.md` (its API knowledge base).
- **User-facing behavior** changes must update `docs-site/` (dogfooded once engine-ready) in
  the same PR.
- **Architectural decisions** are recorded as **ADRs** in `docs/adr/` — small, numbered,
  immutable once accepted (supersede instead of edit).
- **Changesets** generate the changelog; never hand-edit `CHANGELOG.md`.
- Write docs in **clear, simple English**; examples over prose; links over repetition.

## Branching & releases

- `main` is always releasable. We use **trunk-based development** with short-lived branches.
- Versioning: **SemVer**. Pre-1.0: minor bumps for breaking, patch for fixes.
- Releases via **Changesets** + GitHub Actions (Stage 6). No manual `npm publish`.

## Commit hygiene & PR checklist

- [ ] `pnpm format:check`, `pnpm lint`, `pnpm typecheck` pass locally
- [ ] Tests added/updated for behavior changes
- [ ] Changeset added if a package's behavior changed
- [ ] Docs updated (package README / docs-site / ADR as applicable)
- [ ] No unrelated churn (formatting a file you didn't need to touch)

## Accessibility, i18n & performance (we treat these as correctness)

- **a11y:** semantic landmarks, focusable controls, `aria-*` where non-obvious, sufficient
  contrast in both schemes. Lint-a11y in Stage 6.
- **i18n:** all user-visible theme strings go through a locale map, never hard-coded (Stage 2
  scaffolds this). RTL-safe layout assumptions.
- **perf:** built pages are static and self-contained; no render-blocking requests, ship no
  unused CSS/JS. A performance budget is added in Stage 6.

## Conventions I added to the brief (and why)

Beyond the original requirements, these guardrails keep an open-source, multi-shard project
maintainable:

1. **Conventional Commits + Changesets** — automated, honest changelog & semver.
2. **ADRs for every decision** — the "why" survives long after the "what" is obvious.
3. **Docs-as-code + dogfooding** — the tool documents itself; broken docs break CI.
4. **Fixture-driven tests** — a generator is only trustworthy if its output is asserted.
5. **Trunk-based, small PRs** — reviewable diffs, fast integration, low conflict.
6. **Strict TS + Prettier-owned style** — eliminates style arguments entirely.
7. **Dep discipline (`auto-install-peers=false`, no undeclared deps)** — real package boundaries.
8. **a11y / i18n / perf budgets as acceptance criteria**, not afterthoughts.
9. **CODEOWNERS + PR template + SECURITY.md + CoC** — contributor & trust clarity for the
   GitHub community (added in Stage 6).
10. **SPDX licensing (MIT) + `LICENSE` in every published package** — clean redistribution.

## Code of conduct

Participants follow the [Contributor Covenant](CODE_OF_CONDUCT.md). Be kind, assume good
faith, review code not people.

# 0006 — Development conventions

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

The brief asked me (the assistant) to decide tech/architecture/priorities AND to propose any
development-conventions supplement. For an open-source, multi-shard project aiming at the GitHub
community, conventions are a feature: they lower contribution friction and make AI-driven staged
work auditable.

## Decision

Adopt these conventions (operationalized in `CONTRIBUTING.md` + committed tool configs):

1. **Conventional Commits** — machine-parsable history; feeds changelogs and semver.
2. **Changesets** — declarative, PR-reviewed release notes; no hand-edited `CHANGELOG.md`.
3. **Trunk-based, small PRs** — `main` always releasable; short-lived branches; one concern per PR.
4. **Prettier owns format; ESLint owns correctness** — stop style arguments; enforce in CI.
5. **Strict TypeScript + `erasableSyntaxOnly`** — typed APIs and Node type-stripping compatibility.
6. **Dependency discipline** — no phantom deps, ADR required for `core` runtime deps.
7. **Docs-as-code + ADRs** — decisions and user docs are first-class deliverables, reviewed with code.
8. **a11y / i18n / performance as acceptance criteria**, not afterthoughts.
9. **Fixture-driven testing** — assert generator *output*, not just functions.
10. **Open-source trust artifacts** — LICENSE (MIT), SECURITY.md, CODE_OF_CONDUCT.md, and (Stage 6)
    CODEOWNERS + PR/issue templates + GitHub Actions.

## Consequences

- (+) Predictable contribution path; history doubles as documentation; staged AI work stays reviewable.
- (+) GitHub-ready for community collaboration from the first public push.
- (–) Some ceremony (changesets, ADRs). Accepted as the price of an open, multi-package project.

## Governance

Maintainers: to be listed in `CODEOWNERS` before the first public GitHub release. Decisions are by
consensus in PRs, escalated to an ADR when cross-cutting.

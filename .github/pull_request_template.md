## Summary

<!-- What does this PR change, and why? Link the issue with "Closes #NNN" if applicable. -->

## Type of change

- [ ] Bug fix
- [ ] Feature / new plugin
- [ ] Docs / ADR
- [ ] Refactor (no behavior change)

## Sharding & extension rules

- [ ] I added **no** new runtime dependency to `@perfdocs/core` (or opened an ADR explaining why).
- [ ] The change respects the dependency direction: `types ← core ← theme/plugin ← cli`.
- [ ] A new capability is delivered via **hooks/config**, not by editing core to special-case it.
- [ ] This is a single-shard change (one `packages/*` or `examples/*`), kept small.

## Checklist

- [ ] `pnpm install --frozen-lockfile` is clean (ran `pnpm install` if I touched any `package.json`).
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build` all pass.
- [ ] Added/updated Vitest fixtures that assert on **generated output**, not internals.
- [ ] For any notable decision, an ADR is added (`docs/adr/`), and the index is updated.
- [ ] User-facing config/plugin changes are documented (README or docs-site).
- [ ] a11y, i18n and performance budgets were considered (see ADR-0006).

## Test plan

<!-- How did you verify it? Commands run, example sites built, output inspected. -->

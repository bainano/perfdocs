# 0011. Quality net: Vitest + GitHub Actions + Changesets

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

Stages 1–3 grew the engine fast (pluggable renderer, typed frontmatter, slots, theme swap,
i18n, dev server, config validation) with only ad-hoc build runs as proof. For a public
open-source project — especially one whose entire value proposition is "others extend it
without touching the core" — that is not enough. We need:

1. A regression net so a refactor can't silently break the output contract.
2. Reproducible, automated verification on every push/PR.
3. A disciplined release/versioning story as the shards begin to be published.

## Decision

- **Tests: Vitest**, fixture-driven, asserting on **generated output** (HTML structure, routes,
  nav ordering, hook/slot effects) rather than internal call counts. Tests import package
  sources directly (`../src/…`); the zero-build repo means no compile step is needed to run them.
  Suite lives co-located under each package's `test/` and is discovered by a root
  `vitest.config.ts`.
- **CI: GitHub Actions** (`ci.yml`) running the exact same gate we run locally —
  `audit-deps → typecheck → lint → format:check → test → build → build:example` — across
  Node **22 and 24** (our engine floor is `>=22.6.0`, and Node-native `.ts` stripping is the
  load-bearing assumption for zero-build startup). Install uses `--frozen-lockfile` as the
  drift gate proving `package.json` and `pnpm-lock.yaml` never diverge.
- **Releases: Changesets** (`.changeset/`), with an inert `release.yml` (manual dispatch) ready
  to become live the moment we publish to npm. Bumps stay conservative (`patch`) until `0.1.0`;
  the `@perfdocs/types` contract governs when `minor`/`major` is justified.
- **esbuild** (pulled in by Vitest) is declared in `pnpm-workspace.yaml`
  `onlyBuiltDependencies` — the one permitted build script; everything else stays script-free for
  supply-chain hygiene.

## Consequences

- Every extension point now has an executable spec; "it should work" is replaced by "a fixture
  proves it."
- The dependency-direction invariant (ADR-0003) is now **enforced in CI**, not just documented.
- CI is the merge gate; trunk stays releasable at all times (ADR-0006).
- Lockfile reproducibility is machine-checked, closing the earlier hand-edited-lockfile gap.

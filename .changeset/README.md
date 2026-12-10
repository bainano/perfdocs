# Changesets

This repo uses [Changesets](https://github.com/changesets/changesets) to drive semantic
versioning and CHANGELOG generation across the `@perfdocs/*` shards.

**Making a change that ships:**

1. After your PR is ready, run `pnpm changeset` at the repo root.
2. Select the affected package(s) (`@perfdocs/core`, `@perfdocs/cli`, …) and the bump level
   (`major` / `minor` / `patch`).
3. Write a one-line summary — it becomes the CHANGELOG entry.
4. Commit the generated `.changeset/*.md` file alongside your code.

Version bumps are intentionally conservative (`patch`) until the first `0.1.0` release; the
public API contract in `@perfdocs/types` governs when a `minor`/`major` is warranted.

Releases are cut by the `release.yml` workflow via the Changesets GitHub Action once this repo
starts publishing to npm.

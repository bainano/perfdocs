# Architecture Decision Records (ADRs)

This directory is PerfDocs' **decision knowledge base**. Every significant, hard-to-reverse
choice gets a short, immutable record so future contributors (and future us) understand _why_
the system is shaped this way — not just _what_ it does.

## Rules

- **Numbered, append-only.** `000N-title.md`. Never edit an accepted ADR's decision; write a new
  one that `Supersedes` it.
- **Small.** Problem, decision, consequences. If it needs a diagram, link one.
- **Status values:** `Proposed` → `Accepted` → (`Superseded by NNNN` / `Deprecated`).

## Index

| #    | Title                                                                           | Status   |
| ---- | ------------------------------------------------------------------------------- | -------- |
| 0001 | [Record architecture decisions](0001-record-adr.md)                             | Accepted |
| 0002 | [Technology stack](0002-tech-stack.md)                                          | Accepted |
| 0003 | [Sharded pnpm monorepo](0003-monorepo-sharding.md)                              | Accepted |
| 0004 | [Config = data, plugins = hooks](0004-config-and-plugin-api.md)                 | Accepted |
| 0005 | [Theming via design tokens](0005-theming.md)                                    | Accepted |
| 0006 | [Development conventions](0006-dev-conventions.md)                              | Accepted |
| 0007 | [Content pipeline is a plugin (remark/rehype)](0007-content-pipeline-plugin.md) | Accepted |
| 0008 | [Config validation with valibot](0008-config-validation.md)                     | Accepted |
| 0009 | [Dev server: watch + WebSocket, no bundler](0009-dev-server.md)                 | Accepted |
| 0010 | [Typed frontmatter + theme slots](0010-frontmatter-and-slots.md)                | Accepted |
| 0011 | [Quality net: Vitest + GitHub Actions + Changesets](0011-quality-net.md)        | Accepted |
| 0012 | [Asset externalization + CSP](0012-asset-externalization-csp.md)                | Accepted |
| 0013 | [Authoring DX: init, commands, JSON schema, strict CSP](0013-authoring-dx.md)   | Accepted |
| 0014 | [Release & testing strategy](0014-release-and-testing-strategy.md)              | Accepted |

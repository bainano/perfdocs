# PerfDocs Knowledge Base

Central documentation hub for the **project itself** (not the docs _sites_ PerfDocs generates —
those live in `examples/` and, from Stage 6, `docs-site/`).

> In the final form this knowledge base is rendered by PerfDocs itself (dogfooding). Until the
> engine reaches Stage 6, it is plain Markdown in this folder — already browsable on GitHub.

## Read in this order

1. [Architecture](architecture.md) — how the pieces fit and the pipeline contract.
2. [Architecture Decision Records](adr/README.md) — why each hard choice was made:
   - [0001 Record decisions](adr/0001-record-adr.md)
   - [0002 Tech stack](adr/0002-tech-stack.md)
   - [0003 Monorepo sharding](adr/0003-monorepo-sharding.md)
   - [0004 Config & plugin API](adr/0004-config-and-plugin-api.md)
   - [0005 Theming](adr/0005-theming.md)
   - [0006 Dev conventions](adr/0006-dev-conventions.md)
3. [Contributing & conventions](../CONTRIBUTING.md)
4. [Security policy](../SECURITY.md)

## For users of the tool (author guide)

The runnable, rendered version of these lives in the example site and, later, `docs-site/`:

- Getting started — create a config, run `perfdocs dev`.
- Theming — the design-token ladder (tokens → CSS files → layout / custom theme).
- Plugins — the hook surface (`markdown:transform`, `html:head`, `html:attrs`, …).

## Document conventions

- **One topic per page**; link rather than repeat.
- Every public API in `@perfdocs/core` has a doc comment **and** a reference entry.
- Examples are real and copy-pasteable; they are tested by the fixture suite (Stage 6).
- Prefer diagrams + tables over prose for structure.

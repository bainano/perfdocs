# 0008 — Config validation with valibot

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

A docs tool lives or dies by its error messages. A typo in `perfdocs.config.ts` (wrong key,
wrong type, bad `base`, unknown `navFrom`) must produce a **precise, human-readable** error that
points at the exact field — not a stack trace from deep inside the build. TypeScript already
catches most mistakes at authoring time, but users edit `.js`/`.json` configs, and runtime data
(`user` bag, plugin-supplied config) still needs a boundary check.

## Decision

Validate the resolved config with **valibot** at the config boundary (`resolveConfig`):

- `@perfdocs/types` remains the _authoring_ type source; the valibot schema is the _runtime_ gate.
- The schema is written to produce readable failure messages (`parse` → pretty-printed issue list
  with the dot-path of each offending key).
- Validation runs **after** `mergeConfig`, so defaults are applied first and we validate the
  complete shape. Unknown keys are reported (not silently ignored) to catch typos.
- A single `assertValidConfig()` throws a `ConfigValidationError` carrying structured issues,
  which the CLI renders in color.

Chosen over alternatives (see ADR-0002 stack discussion):

- **zod** — great DX, but a larger runtime + more transitive deps; heavier than a config gate needs.
- **ajv / JSON Schema** — standards-based but awkward TS inference and clunky error UX for this
  shape.
- **hand-rolled** — zero deps, but every field is bespoke error text and drifts from the types.

valibot is small, tree-shakeable, functional, and its static-inferred type stays aligned with the
`@perfdocs/types` interfaces (we `satisfies`-check the schema against the interface).

## Consequences

- (+) One dependency (`valibot`) inside `@perfdocs/core`; adds a fast startup gate.
- (+) Config errors become a first-class, testable output — good for the docs and for users.
- (–) Schema and interface are two descriptions of the same shape; kept in sync by a `satisfies`
  assertion in tests (Stage 6) so they cannot silently diverge.

# 0001 — Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-09

## Context

PerfDocs is being built from scratch by an AI driving all technical decisions, in explicit
stages, for eventual open-source contribution. Without a record, the reasoning behind choices
(why these three config axes, why a sharded monorepo, why tokens) evaporates into code, which
hurts review, onboarding and trust — the opposite of what an open-source project needs.

## Decision

Adopt lightweight ADRs in `docs/adr/`. One numbered Markdown file per decision with a fixed
template: Status · Context · Decision · Consequences. Treat them as immutable; supersede rather
than rewrite.

## Consequences

- (+) Decisions are reviewable and durable; contributes can disagree with *evidence*, not vibes.
- (+) Doubles as part of the public knowledge base the brief asks for.
- (–) A small documentation tax per meaningful change; kept cheap by the template.

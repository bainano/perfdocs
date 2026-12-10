---
title: 'PerfDocs 0.3: the plugin era'
description: 'Stages 1–3 landed the engine; now the first-party plugin suite shows what hooks can do.'
date: 2026-12-01
tags: [release, plugins]
---

# PerfDocs 0.3: the plugin era

Stages 1 through 3 hardened the engine — a pluggable renderer, typed frontmatter, theme slots,
swappable themes, and a dependency-direction audit. This release turns attention to the
**feature surface**: five official plugins, every one of them assembled purely from hooks.

## Why it matters

A docs tool lives or dies by its extension story. If the maintainers had to edit the core to add
search or SEO, the surface would be closed. It isn't — this very page was produced by running the
plugins against an unmodified engine.

- Search indexes the whole collection at build time.
- RSS reads the content collection's `date` frontmatter.
- SEO derives canonical + Open Graph from `config.site.url`.

Read on in [the second post](/blog/whats-next).

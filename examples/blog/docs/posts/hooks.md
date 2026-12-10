---
title: Why hooks beat forks
description: Every feature in PerfDocs is a plugin, so you never fork the core to get what you need.
date: 2026-11-20
order: 2
tags: [architecture, plugins]
---

# Why hooks beat forks

Most docs tools make you choose between "the default behavior" and "submit a PR to the core".
PerfDocs exposes a hook surface, so search, RSS, tabs and SEO are all **ordinary plugins** that the
engine knows nothing about. Forks go stale; hooks stay compatible.

> The proof is this very site — it uses four plugins and zero core edits.

---
title: Design tokens as the theming contract
description: Appearance is data. Override any CSS variable and the whole skin changes — no theme source edits.
date: 2026-12-05
order: 1
tags: [theming, design-tokens]
---

# Design tokens as the theming contract

The default theme reads its entire look from `--pd-*` custom properties. A site can override any of
them in config (`theme.tokens`) or in a plain CSS file, and even retint light and dark independently
(`theme.schemes`). That three-layer ladder — theme defaults → user CSS → token overrides — is why
custom skins never require touching the theme package.

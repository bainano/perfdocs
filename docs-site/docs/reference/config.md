---
title: Config Reference
description: Every declarative option, with defaults.
order: 4
---

# Config Reference

The full declarative surface validated at build time by `@perfdocs/core` (valibot). Unknown keys are
reported with an exact path. Run `perfdocs schema` to emit a JSON Schema for editor autocomplete.

## `site`

| Key           | Type                        | Default    | Notes                                    |
| ------------- | --------------------------- | ---------- | ---------------------------------------- |
| `title`       | string                      | `PerfDocs` | header + `<title>`                       |
| `description` | string                      | —          | meta description fallback                |
| `url`         | uri                         | —          | enables canonical/OG/absolute sitemap    |
| `base`        | string                      | `/`        | sub-path; normalized with trailing slash |
| `navFrom`     | `auto\|frontmatter\|config` | `auto`     | how navigation is ordered                |
| `nav`         | `{text,link}[]`             | —          | explicit nav                             |
| `footer`      | string                      | —          | footer HTML                              |

## `theme`

| Key       | Type                 | Notes                             |
| --------- | -------------------- | --------------------------------- |
| `layout`  | `docs\|single\|wide` | base skeleton                     |
| `tokens`  | `{--var:value}`      | global token overrides            |
| `schemes` | `{light,dark}`       | per-scheme tokens                 |
| `css`     | `string[]`           | CSS files inlined after the theme |

## `build`

| Key            | Type     | Default   | Notes                                     |
| -------------- | -------- | --------- | ----------------------------------------- |
| `srcDir`       | string   | `docs`    |                                           |
| `outDir`       | string   | `dist`    |                                           |
| `extensions`   | string[] | `['.md']` |                                           |
| `prettyUrls`   | boolean  | `true`    | `/x/index.html` vs `/x.html`              |
| `inlineAssets` | boolean  | `true`    | `false` → externalize CSS/JS (strict CSP) |
| `csp`          | string   | —         | emitted as a CSP `<meta>`                 |

## `i18n`, `markdown`, `user`, `themeModule`, `plugins`

See [Theming](/guide/theming) and [Writing plugins](/guide/plugins).

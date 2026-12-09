# Writing plugins

A PerfDocs plugin is `{ name, setup(ctx) }`. Inside `setup` you get the typed hook registrar and
the resolved config. This whole page was rendered by a site whose **plugins do everything you
see below** — none of it required touching the core.

## The hook surface

| Hook                 | Mode      | What this demo does                     |
| -------------------- | --------- | --------------------------------------- |
| `markdown:transform` | waterfall | (in `basic`) emoji shortcodes           |
| `markdown:render`    | waterfall | `mdx()` replaces the renderer           |
| `html:transform`     | waterfall | **reading-time badge + edit link** here |
| `html:head`          | collect   | **injects `perfdocs:route` meta**       |
| `html:attrs`         | merge     | **sets `data-theme-hooks`**             |
| `body:prepend`       | collect   | banners/scripts                         |
| `build:start`        | collect   | before content is discovered            |
| `build:end`          | collect   | **writes `sitemap.xml`** here           |

## Try asserting them

After `perfdocs build`, open the HTML:

- a `☕ N min read` line above the content,
- a `✎ Edit this page` link below,
- `<meta name="perfdocs:route" content="...">` in the head,
- `<html ... data-theme-hooks="on">`,
- and a generated `dist/sitemap.xml` listing every route.

Plugins compose in registration order, which is exactly how `readingTime` and `editLink` both
chain through `html:transform` without fighting.

# A different skin

This site uses **no sidebar and no TOC** — just a centered editorial column, serif body text and
a single accent color. Yet it is built by the exact same engine and the exact same
`@perfdocs/plugin-mdx` pipeline you saw in the `basic` example.

The only difference is that `perfdocs.config.ts` supplies `themeModule`. That proves a central
claim: `theme-default` is not privileged — any `{ name, css(), render(ctx) }` object can replace
it, fully, without forking the core.

## Same content features work

::: tip Callouts, anchors, everything
Because the renderer (mdx pipeline) and the theme are independent, this minimalist theme receives
identical `ctx.page.html`, `ctx.nav`, `ctx.toc` and `ctx.css` inputs as any other theme.
:::

- headings get ids
- GFM tables and code fences render
- the design-token CSS is still composed and handed to `ctx.css`

Read the [About](/about) page to see the second route.

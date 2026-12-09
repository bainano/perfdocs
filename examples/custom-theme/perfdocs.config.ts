import { defineConfig } from '@perfdocs/core';
import { mdx } from '@perfdocs/plugin-mdx';
import type { RenderContext, ThemeModule } from '@perfdocs/types';

/**
 * A completely different theme — no sidebar, no TOC, single centered column, editorial serif.
 * It is provided through `config.themeModule`, so `perfdocs dev` renders the SAME pipeline
 * through a different look. This is the point: `theme-default` is just one theme package; any
 * `{ name, css(), render(ctx) }` object can replace it without forking anything.
 */
const minimalist: ThemeModule = {
  name: 'minimalist',
  css() {
    return `
:root { --ink:#171717; --paper:#faf9f7; --accent:#b23a48; --muted:#6b6b6b; }
* { box-sizing:border-box }
body{ margin:0; background:var(--paper); color:var(--ink);
  font:400 18px/1.75 Georgia,"Times New Roman",serif; }
.wrap{ max-width:640px; margin:0 auto; padding:64px 24px 120px }
.brand a{ font:700 22px/1 system-ui,sans-serif; color:var(--ink); text-decoration:none; letter-spacing:.02em }
.topnav{ margin:18px 0 40px; font:500 14px/1 system-ui,sans-serif }
.topnav a{ color:var(--muted); text-decoration:none; margin-right:18px }
.topnav a:hover,.topnav a.active{ color:var(--accent) }
article h1{ font:700 40px/1.15 system-ui,sans-serif; margin:.2em 0 .6em; letter-spacing:-.02em }
article h2{ font:700 24px/1.2 system-ui,sans-serif; margin:1.6em 0 .5em }
article a{ color:var(--accent) }
article p,article li{ color:#333 }
article :not(pre)>code{ background:#efece7; padding:.12em .4em; border-radius:4px; font-family:ui-monospace,monospace; font-size:.85em }
article pre{ background:#1b1b1b; color:#e8e8e8; padding:18px; border-radius:8px; overflow:auto; font-size:14px }
article blockquote{ border-left:3px solid var(--accent); margin:1.4em 0; padding:.2em 1.2em; color:var(--muted); font-style:italic }
.pd-h-anchor{ display:none }
.pd-callout{ background:#fff; border:1px solid #e7e2da; border-left:4px solid var(--accent); border-radius:6px; padding:12px 16px; margin:1.4em 0; font-size:16px }
.pd-callout-title{ font:700 14px/1 system-ui,sans-serif; color:var(--accent); margin-bottom:6px; text-transform:uppercase; letter-spacing:.06em }
hr{ border:0; border-top:1px solid #e7e2da; margin:2.4em 0 }
    `;
  },
  render(ctx: RenderContext): string {
    const nav = ctx.nav
      .map(
        (n) =>
          `<a href="${esc(n.link)}" class="${n.link.replace(ctx.config.site.base, '/') || '/' === ctx.page.route ? 'active' : ''}">${esc(n.text)}</a>`,
      )
      .join('');
    return `<!doctype html>
<html lang="${esc(ctx.htmlAttrs.lang ?? 'en')}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(ctx.title)}</title>
<style>${ctx.css}</style>${ctx.head}
</head>
<body>
  <main class="wrap">
    <div class="brand"><a href="${esc(ctx.urls.home)}">${esc(ctx.config.site.title)}</a></div>
    <nav class="topnav">${nav}</nav>
    <article>${ctx.page.html}</article>
  </main>
</body>
</html>`;
  },
};

function esc(s: string): string {
  return String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
  );
}

export default defineConfig({
  site: {
    title: 'Minimal',
    description: 'A custom-theme example — same engine, different skin.',
  },
  // 👇 the whole look comes from config, not the injected default theme.
  themeModule: minimalist,
  plugins: [mdx()],
});

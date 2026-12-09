import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { RenderContext, ThemeModule, PageMeta } from '@perfdocs/core';

const CSS = readFileSync(fileURLToPath(new URL('../theme.css', import.meta.url)), 'utf8');

/** Default theme: docs layout with header nav, sidebar, content, right-hand TOC. */
export const theme: ThemeModule = {
  name: 'default',
  css: () => CSS,
  render(ctx: RenderContext): string {
    const attrs = { ...ctx.htmlAttrs, 'data-layout': ctx.config.theme.layout ?? 'docs' };
    const attrStr = Object.entries(attrs)
      .map(([k, v]) => `${k}="${escapeAttr(v)}"`)
      .join(' ');

    const t = ctx.i18n?.t ?? ((_key: string, fb: string) => fb);
    const sidebar = renderSidebar(ctx, t);
    const toc = renderToc(ctx, t);
    const topNav = (ctx.config.site.nav ?? [])
      .map((a) => `<a href="${escapeAttr(a.link)}">${escapeHtml(a.text)}</a>`)
      .join('');

    const title = ctx.config.site.title;
    const footer = ctx.config.site.footer
      ? `<div class="pd-footer">${ctx.config.site.footer}</div>`
      : `<div class="pd-footer">Built with <a href="https://github.com/your-org/perfdocs">PerfDocs</a></div>`;

    return `<!doctype html>
<html ${attrStr}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escapeAttr(ctx.config.site.description ?? '')}">
<link rel="canonical" href="${escapeAttr(ctx.urls.current)}">
<title>${escapeHtml(ctx.title)}</title>
<style>${ctx.css}</style>
${ctx.head}
</head>
<body>
${ctx.bodyPrepend}
<header class="pd-header">
  <a class="pd-brand" href="${escapeAttr(ctx.urls.home)}"><span class="dot"></span>${escapeHtml(title)}</a>
  <nav class="pd-nav">${topNav}</nav>
  <button class="pd-scheme-toggle" id="pd-scheme-toggle" aria-label="${escapeAttr(t('toggleScheme', 'Toggle color scheme'))}">◐</button>
</header>
<div class="pd-shell">
  <aside class="pd-sidebar">${sidebar}</aside>
  <main class="pd-main">
    <article class="pd-content">${ctx.page.html}</article>
  </main>
  ${toc}
</div>
${footer}
<script>${SCHEME_SCRIPT}</script>
</body>
</html>
`;
  },
};

function renderSidebar(ctx: RenderContext, t: (k: string, fb: string) => string): string {
  if (ctx.nav.length === 0) return '';
  const current = ctx.page.route;
  const links = ctx.nav
    .map((a) => {
      const target = a.link.replace(ctx.config.site.base, '/') || '/';
      const isActive = target === current || (target !== '/' && current.startsWith(target));
      return `<a href="${escapeAttr(a.link)}" class="${isActive ? 'active' : ''}">${escapeHtml(a.text)}</a>`;
    })
    .join('\n      ');
  return `<div class="group-title">${escapeHtml(t('docs', 'Docs'))}</div>\n      ${links}`;
}

function renderToc(ctx: RenderContext, t: (k: string, fb: string) => string): string {
  if (ctx.toc.length === 0) return '<aside class="pd-toc"></aside>';
  const items = ctx.toc
    .map(
      (it) => `<a class="lvl-${it.level}" href="#${escapeAttr(it.id)}">${escapeHtml(it.text)}</a>`,
    )
    .join('\n      ');
  return `<aside class="pd-toc"><div class="toc-title">${escapeHtml(t('onThisPage', 'On this page'))}</div>${items}</aside>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c] ?? c);
}
function escapeAttr(s: string): string {
  return String(s).replace(/[&"]/g, (c) => ({ '&': '&amp;', '"': '&quot;' })[c] ?? c);
}

/** Inline, dependency-free: initial scheme from storage/system, plus a toggle. */
const SCHEME_SCRIPT = `
(function(){
  var root=document.documentElement;
  var saved=localStorage.getItem('pd-scheme');
  var mql=window.matchMedia('(prefers-color-scheme: dark)');
  function apply(s){ if(s){root.setAttribute('data-scheme',s);} else {root.removeAttribute('data-scheme');} }
  apply(saved || (mql.matches?'dark':'light'));
  var btn=document.getElementById('pd-scheme-toggle');
  if(btn)btn.addEventListener('click',function(){
    var next=(root.getAttribute('data-scheme')==='dark')?'light':'dark';
    root.setAttribute('data-scheme',next);localStorage.setItem('pd-scheme',next);
  });
})();
`;

export default theme;
export type { PageMeta };

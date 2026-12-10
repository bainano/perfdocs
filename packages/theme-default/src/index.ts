import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { RenderContext, ThemeModule, PageMeta } from '@perfdocs/core';

const CSS = readFileSync(fileURLToPath(new URL('../theme.css', import.meta.url)), 'utf8');

/** Default theme: docs layout with header nav, sidebar, content, right-hand TOC. */
export const theme: ThemeModule = {
  name: 'default',
  css: () => CSS,
  render(ctx: RenderContext): string {
    // Default layout, then ctx.htmlAttrs may override (e.g. per-page `layout:` frontmatter).
    const attrs = { 'data-layout': ctx.config.theme.layout ?? 'docs', ...ctx.htmlAttrs };
    const attrStr = Object.entries(attrs)
      .map(([k, v]) => `${k}="${escapeAttr(v)}"`)
      .join(' ');
    const desc =
      (ctx.page.frontmatter?.['description'] as string | undefined) ??
      ctx.config.site.description ??
      '';

    const t = ctx.i18n?.t ?? ((_key: string, fb: string) => fb);
    const sidebar = renderSidebar(ctx, t);
    const toc = renderToc(ctx, t);
    const topNav = (ctx.config.site.nav ?? [])
      .map((a) => `<a href="${escapeAttr(a.link)}">${escapeHtml(a.text)}</a>`)
      .join('');

    const title = ctx.config.site.title;
    const s = ctx.slots ?? {};
    const footerInner = ctx.config.site.footer
      ? ctx.config.site.footer
      : `Built with <a href="https://github.com/bainano/perfdocs">PerfDocs</a>`;
    const footer = `<footer class="pd-footer">${s['footer:start'] ?? ''}${footerInner}${s['footer:end'] ?? ''}</footer>`;

    return `<!doctype html>
<html ${attrStr}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escapeAttr(desc)}">
<link rel="canonical" href="${escapeAttr(ctx.urls.current)}">
<title>${escapeHtml(ctx.title)}</title>
${ctx.assets?.cssHref ? `<link rel="stylesheet" href="${escapeAttr(ctx.assets.cssHref)}">` : `<style>${ctx.css}</style>`}
${ctx.head}
</head>
<body>
${s['body:start'] ?? ''}
${ctx.bodyPrepend}
<header class="pd-header">
  ${s['header:start'] ?? ''}
  <a class="pd-brand" href="${escapeAttr(ctx.urls.home)}"><span class="dot"></span>${escapeHtml(title)}</a>
  <nav class="pd-nav">${topNav}</nav>
  <button class="pd-scheme-toggle" id="pd-scheme-toggle" aria-label="${escapeAttr(t('toggleScheme', 'Toggle color scheme'))}">◐</button>
  ${s['header:end'] ?? ''}
</header>
<div class="pd-shell">
  <aside class="pd-sidebar">
    ${s['sidebar:start'] ?? ''}
    ${sidebar}
    ${s['sidebar:end'] ?? ''}
  </aside>
  <main class="pd-main">
    <article class="pd-content">
      ${s['content:start'] ?? ''}
      ${ctx.page.html}
      ${s['content:end'] ?? ''}
    </article>
  </main>
  ${toc}
</div>
${footer}
<script>${SCHEME_SCRIPT}</script>
${s['body:end'] ?? ''}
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

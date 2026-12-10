import { readdir, mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { resolveConfig } from './config.ts';
import { renderMarkdown, extractTitle, slugify, splitFrontmatter } from './markdown.ts';
import { composeCss, buildToc } from './render.ts';
import { parseFrontmatter } from './frontmatter.ts';
import { HookRegistry } from './hooks.ts';
import type {
  PageMeta,
  PerfDocsConfig,
  Plugin,
  PluginContext,
  ResolvedConfig,
  ThemeModule,
  NavItem,
  LocaleConfig,
  Frontmatter,
} from './types.ts';

/** Standard named slots a theme may render; plugins fill them via `slot:fill`. */
export const STANDARD_SLOTS = [
  'header:start',
  'header:end',
  'sidebar:start',
  'sidebar:end',
  'content:start',
  'content:end',
  'footer:start',
  'footer:end',
  'body:start',
  'body:end',
] as const;

export interface BuildOptions {
  root: string;
  config?: string;
  theme: ThemeModule;
  inline?: PerfDocsConfig;
  /** Plugins merged after the user's `config.plugins` (CLI injects dev-mode helpers here). */
  additionalPlugins?: Plugin[];
  verbose?: boolean;
}

export interface BuildResult {
  config: ResolvedConfig;
  pages: PageMeta[];
  outDir: string;
  indexRoute: string;
}

/** A page discovered but not yet rendered. */
interface Stub {
  abs: string;
  srcPath: string;
  body: string;
  fm: Frontmatter;
  /** Full public route, locale segment included (e.g. `/zh/guide/x`). */
  route: string;
  /** Route with the locale segment stripped, for in-locale ordering/active state. */
  scopeRoute: string;
  locale: string;
  label: string;
  order: number | undefined;
}

/**
 * The end-to-end static build. Two phases:
 *
 *   A. discover + parse frontmatter → route/locale/title/order per file
 *      (so navigation can be ordered BEFORE rendering)
 *   B. per page: markdown:transform → markdown:render(fallback marked) →
 *      html:transform → collect(head/attrs/body) → theme.render → write
 *
 * Everything a user can influence goes through config or hooks; this file is never edited to
 * add features — the whole extensibility promise.
 */
export async function build(opts: BuildOptions): Promise<BuildResult> {
  const config = opts.inline
    ? (await import('./config.ts')).mergeConfig(
        opts.root,
        path.resolve(opts.root, 'perfdocs.config.ts'),
        opts.inline,
      )
    : await resolveConfig(opts.root, opts.config);

  const hooks = new HookRegistry();
  await setupPlugins([...config.plugins, ...(opts.additionalPlugins ?? [])], {
    config,
    root: opts.root,
    hooks,
  });
  await hooks.run('build:start', undefined as never);

  // A config-provided themeModule overrides the CLI-injected default — themes are swappable.
  const activeTheme = config.themeModule ?? opts.theme;

  const srcAbs = path.resolve(opts.root, config.build.srcDir);
  if (!existsSync(srcAbs)) throw new Error(`Source directory not found: ${srcAbs}`);

  const css = await composeCss(config, activeTheme.css());

  // --- Phase A: discover & stub ---
  const files = await discoverPages(srcAbs, config.build.extensions);
  const stubs: Stub[] = [];
  for (const abs of files) {
    const raw = await readFile(abs, 'utf8');
    const { data: rawFm, body } = splitFrontmatter(raw);
    const srcPath = path.relative(opts.root, abs).replace(/\\/g, '/');
    const fm = parseFrontmatter(rawFm, srcPath);
    if (fm.draft) {
      if (opts.verbose) console.log(`  ⤬ ${routeFor(abs, srcAbs)} (draft)`);
      continue;
    }
    const route = routeFor(abs, srcAbs);
    const { locale, scopeRoute } = resolveLocale(route, config.i18n);
    stubs.push({
      abs,
      srcPath,
      body,
      fm,
      route,
      scopeRoute,
      locale,
      label: fm.sidebarTitle ?? fm.title ?? deriveTitle(body) ?? titleFromRoute(scopeRoute),
      order: typeof fm.order === 'number' ? fm.order : undefined,
    });
  }

  // --- Navigation, scoped per locale + ordered by mode ---
  const navByLocale = buildNav(stubs, config);

  // --- Phase B: render ---
  const outAbs = path.resolve(opts.root, config.build.outDir);
  const pages: PageMeta[] = [];

  // Asset externalization + CSP (ADR-0012). By default CSS is inlined (portable, zero-request).
  // `inlineAssets:false` writes it once to `assets/perfdocs.css` and themes link it instead —
  // the precondition for a CSP without `style-src 'unsafe-inline'`.
  const assetFiles = new Map<string, string>(); // content-hash → emitted filename (dedupe)
  let assets: { cssHref?: string } | undefined;
  if (!config.build.inlineAssets) {
    const cssDir = path.join(outAbs, 'assets');
    await mkdir(cssDir, { recursive: true });
    await writeFile(path.join(cssDir, 'perfdocs.css'), css, 'utf8');
    assets = { cssHref: `${config.site.base}assets/perfdocs.css` };
  }
  const cspMeta = config.build.csp
    ? `<meta http-equiv="Content-Security-Policy" content="${config.build.csp.replace(/"/g, '&quot;')}">`
    : '';

  for (const s of stubs) {
    const page: PageMeta = {
      srcPath: s.srcPath,
      route: s.route,
      title: s.scopeRoute === '/' ? s.label || config.site.title : s.label,
      raw: s.body,
      html: '',
      frontmatter: s.fm,
    };

    let currentRaw = s.body;
    currentRaw = ((await hooks.run('markdown:transform', { page, raw: currentRaw }, currentRaw)) ??
      currentRaw) as string;

    const rendered = (await hooks.run(
      'markdown:render',
      { page, raw: currentRaw, config },
      '',
    )) as string;
    page.html = rendered || (await renderMarkdown(currentRaw, config.markdown));
    page.title = extractTitle(page.html, page.title);

    page.html = ((await hooks.run('html:transform', { page, html: page.html }, page.html)) ??
      page.html) as string;

    const head = (await hooks.run('html:head', { page })) as string;
    const bodyPrepend = (await hooks.run('body:prepend', { page })) as string;
    const pluginAttrs = (await hooks.run('html:attrs', { page })) as Record<string, string>;

    // Per-page layout override (theme prefers htmlAttrs["data-layout"] when present).
    if (s.fm.layout) pluginAttrs['data-layout'] = s.fm.layout;
    const htmlAttrs = { lang: s.locale, ...pluginAttrs };

    // Resolve standard theme slots for this page (plugins contribute via `slot:fill`).
    const slots: Record<string, string> = {};
    for (const name of STANDARD_SLOTS) {
      slots[name] = (await hooks.run('slot:fill', { page, slot: name })) as string;
    }

    const t = makeT(config.i18n, s.locale);
    const ctx = {
      page,
      config,
      css,
      assets,
      head: cspMeta + head,
      htmlAttrs,
      bodyPrepend,
      nav: navByLocale.get(s.locale) ?? [],
      slots,
      title: page.title === config.site.title ? page.title : `${page.title} · ${config.site.title}`,
      toc: buildToc(page.html),
      urls: { home: config.site.base, current: withBase(config.site.base, s.route) },
      i18n: { locale: s.locale, t },
    };

    let htmlDoc = activeTheme.render(ctx as never);
    if (!config.build.inlineAssets) {
      htmlDoc = await externalizeInline(htmlDoc, outAbs, config.site.base, assetFiles);
    }
    await writePage(outAbs, s.route, htmlDoc, config.build.prettyUrls);
    pages.push(page);

    if (opts.verbose) console.log(`  ✓ ${s.route}`);
  }

  await hooks.run('build:end', { config, outDir: outAbs, root: opts.root, pages });

  return { config, pages, outDir: outAbs, indexRoute: '/' };
}

// --- navigation -----------------------------------------------------------

function buildNav(stubs: Stub[], config: ResolvedConfig): Map<string, NavItem[]> {
  const byLocale = new Map<string, Stub[]>();
  for (const s of stubs) {
    const arr = byLocale.get(s.locale) ?? [];
    arr.push(s);
    byLocale.set(s.locale, arr);
  }

  const navOrder = new Map<string, number>();
  (config.site.nav ?? []).forEach((n, i) => {
    const key = n.link.replace(config.site.base, '/') || '/';
    navOrder.set(key, i);
  });

  const out = new Map<string, NavItem[]>();
  const mode = config.site.navFrom;
  for (const [locale, list] of byLocale) {
    const t = makeT(config.i18n, locale);
    const sorted = [...list].sort((a, b) => {
      if ((a.scopeRoute === '/') !== (b.scopeRoute === '/')) return a.scopeRoute === '/' ? -1 : 1;
      if (mode !== 'auto') {
        const oa = a.order ?? Number.MAX_SAFE_INTEGER;
        const ob = b.order ?? Number.MAX_SAFE_INTEGER;
        if (oa !== ob) return oa - ob;
      }
      if (mode === 'config') {
        const ca = navOrder.get(a.scopeRoute) ?? Number.MAX_SAFE_INTEGER;
        const cb = navOrder.get(b.scopeRoute) ?? Number.MAX_SAFE_INTEGER;
        if (ca !== cb) return ca - cb;
      }
      return a.route.localeCompare(b.route);
    });
    out.set(
      locale,
      sorted.map((s) => ({
        text: s.scopeRoute === '/' ? t('introduction', 'Introduction') : s.label,
        link: withBase(config.site.base, s.route),
      })),
    );
  }
  return out;
}

// --- i18n -----------------------------------------------------------------

function resolveLocale(
  route: string,
  i18n: LocaleConfig | undefined,
): { locale: string; scopeRoute: string } {
  if (!i18n || i18n.locales.length === 0) return { locale: 'en', scopeRoute: route };
  const seg = route.split('/').filter(Boolean)[0];
  if (seg && i18n.locales.includes(seg) && seg !== (i18n.rootLocale ?? i18n.defaultLocale)) {
    const rest = route.replace(new RegExp(`^/${seg}`), '') || '/';
    return { locale: seg, scopeRoute: rest };
  }
  return { locale: i18n.defaultLocale, scopeRoute: route };
}

function makeT(i18n: LocaleConfig | undefined, locale: string) {
  const merged = {
    ...(i18n?.messages?.[i18n.defaultLocale] ?? {}),
    ...(i18n?.messages?.[locale] ?? {}),
  };
  return (key: string, fallback: string): string => merged[key] ?? fallback;
}

// --- helpers --------------------------------------------------------------

async function setupPlugins(plugins: Plugin[], base: Omit<PluginContext, 'info' | 'warn'>) {
  const ctx: PluginContext = {
    ...base,
    info: (...a) => console.log('[perfdocs]', ...a),
    warn: (...a) => console.warn('[perfdocs]', ...a),
  };
  for (const p of plugins) {
    if (typeof p.setup === 'function') await p.setup(ctx);
  }
}

async function discoverPages(dir: string, extensions: string[]): Promise<string[]> {
  const out: string[] = [];
  const walk = async (d: string) => {
    const entries = await readdir(d, { withFileTypes: true });
    for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const abs = path.join(d, e.name);
      if (e.isDirectory()) {
        if (e.name.startsWith('_') || e.name.startsWith('.')) continue;
        await walk(abs);
      } else if (extensions.some((x) => e.name.endsWith(x))) {
        out.push(abs);
      }
    }
  };
  await walk(dir);
  return out;
}

function routeFor(abs: string, srcAbs: string): string {
  const rel = path.relative(srcAbs, abs).replace(/\\/g, '/');
  const noExt = rel.replace(/\.[^.]+$/, '');
  const clean = noExt.replace(/(^|\/)index$/, (m: string) => (m === 'index' ? '' : '/'));
  return clean === '' ? '/' : `/${clean}`;
}

function deriveTitle(md: string): string | undefined {
  const m = /^#\s+(.+?)\s*$/m.exec(md);
  return m?.[1]?.replace(/[:][a-z0-9_+-]+[:]/gi, '').trim() || undefined;
}

function titleFromRoute(route: string): string {
  const seg = route.split('/').filter(Boolean).pop() ?? 'Document';
  return seg.charAt(0).toUpperCase() + seg.slice(1).replace(/[-_]/g, ' ');
}

function withBase(base: string, route: string): string {
  if (route === '/') return base;
  return `${base}${route.replace(/^\//, '')}`;
}

/**
 * Write-time asset extraction (ADR-0012, Stage 5.4). When `inlineAssets:false`, every inline
 * `<style>` block and every inline `<script>` (no `src`) is pulled out into a content-hash-named
 * file under `assets/` and re-linked. That is what makes a strict CSP possible: the page carries no
 * inline styles or scripts, so `style-src`/`script-src` can omit `'unsafe-inline'` and rely on
 * `'self'` + the user's external origins. Deduplicated by hash so identical snippets share one file.
 */
async function externalizeInline(
  html: string,
  outAbs: string,
  base: string,
  files: Map<string, string>,
): Promise<string> {
  const assetsDir = path.join(outAbs, 'assets');
  const emit = async (content: string, kind: 'css' | 'js'): Promise<string> => {
    const hash = createHash('sha256').update(content).digest('hex').slice(0, 16);
    const name = `pd-${hash}.${kind}`;
    if (!files.has(hash)) {
      await mkdir(assetsDir, { recursive: true });
      await writeFile(path.join(assetsDir, name), content, 'utf8');
      files.set(hash, name);
    }
    return `${base}assets/${name}`;
  };

  // Inline <style>…</style> (skip the already-linked perfdocs.css, which has no inline body).
  let out = html;
  const styleRe = /<style>([\s\S]*?)<\/style>/gi;
  for (const m of [...out.matchAll(styleRe)]) {
    const body = m[1] ?? '';
    if (!body.trim()) continue;
    const href = await emit(body, 'css');
    out = out.replace(m[0], `<link rel="stylesheet" href="${href}">`);
  }

  // Inline <script…>…</script> that have no src=. Preserve their attributes (e.g. defer), drop body.
  const scriptRe = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  for (const m of [...out.matchAll(scriptRe)]) {
    const attrs = m[1] ?? '';
    const body = m[2] ?? '';
    if (/\bsrc\s*=/.test(attrs) || !body.trim()) continue; // external or empty → leave
    const typeMatch = /type\s*=\s*["']([^"']+)["']/i.exec(attrs);
    const isModule = typeMatch?.[1] === 'module';
    const href = await emit(body, 'js');
    const keepAttrs = attrs.replace(/\s*type\s*=\s*["']module["']/i, '');
    out = out.replace(
      m[0],
      `<script${keepAttrs} src="${href}"${isModule ? ' type="module"' : ''}></script>`,
    );
  }
  return out;
}

async function writePage(
  outAbs: string,
  route: string,
  html: string,
  pretty: boolean,
): Promise<void> {
  const rel =
    route === '/'
      ? 'index.html'
      : pretty
        ? `${route.slice(1)}/index.html`
        : `${route.slice(1)}.html`;
  const target = path.join(outAbs, rel);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, html, 'utf8');
}

export { slugify, pathToFileURL };

import { readdir, mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { resolveConfig } from './config.ts';
import { renderMarkdown, extractTitle, slugify, splitFrontmatter } from './markdown.ts';
import { composeCss, buildToc } from './render.ts';
import { HookRegistry } from './hooks.ts';
import type {
  PageMeta,
  PerfDocsConfig,
  Plugin,
  PluginContext,
  ResolvedConfig,
  ThemeModule,
  NavItem,
} from './types.ts';

export interface BuildOptions {
  /** Absolute project root (contains srcDir/outDir). */
  root: string;
  /** Path to a config file; auto-discovered when omitted. */
  config?: string;
  /** Active theme. The CLI injects `@perfdocs/theme-default`. */
  theme: ThemeModule;
  /** Inline config for programmatic use / tests (skips file load when provided). */
  inline?: PerfDocsConfig;
  /** Log each written route. */
  verbose?: boolean;
}

export interface BuildResult {
  config: ResolvedConfig;
  pages: PageMeta[];
  outDir: string;
  indexRoute: string;
}

/**
 * The end-to-end static build. This function IS the pipeline the docs describe:
 *
 *   config → plugin setup → build:start → [discover → markdown:transform → render →
 *   html:transform → collect(head/attrs/body) → theme.render → write] × N
 *
 * Plugins influence every stage through hooks only; none of this file is modified to
 * add functionality, which is the whole extensibility promise.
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
  await setupPlugins(config.plugins, { config, root: opts.root, hooks });

  await hooks.run('build:start', undefined as never);

  const srcAbs = path.resolve(opts.root, config.build.srcDir);
  if (!existsSync(srcAbs)) {
    throw new Error(`Source directory not found: ${srcAbs}`);
  }

  const themeCss = opts.theme.css();
  const css = await composeCss(config, themeCss);

  const files = await discoverPages(srcAbs, config.build.extensions);
  const routes = files.map((abs) => routeFor(abs, srcAbs));
  const nav: NavItem[] = routes
    .map((r, i) => ({ route: r.route, srcPath: files[i]! }))
    .sort((a, b) => orderRank(a.route) - orderRank(b.route) || a.route.localeCompare(b.route))
    .map((x) => ({
      text: x.route === '/' ? 'Introduction' : titleFromRoute(x.route),
      link: withBase(config.site.base, x.route),
    }));

  const outAbs = path.resolve(opts.root, config.build.outDir);
  const pages: PageMeta[] = [];

  for (const [i, abs] of files.entries()) {
    const route = routes[i]!.route;
    const raw = await readFile(abs, 'utf8');
    const { data: frontmatter, body } = splitFrontmatter(raw);

    const page: PageMeta = {
      srcPath: path.relative(opts.root, abs).replace(/\\/g, '/'),
      route,
      title:
        (typeof frontmatter['title'] === 'string' ? frontmatter['title'] : undefined) ??
        (route === '/' ? config.site.title : titleFromRoute(route)),
      raw: body,
      html: '',
      frontmatter,
    };

    let currentRaw = body;
    currentRaw = ((await hooks.run('markdown:transform', { page, raw: currentRaw }, currentRaw)) ??
      currentRaw) as string;

    // Renderer is pluggable: if a plugin produced HTML via `markdown:render`, use it;
    // otherwise fall back to the built-in marked pipeline.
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
    const htmlAttrs = { lang: 'en', ...pluginAttrs };

    const ctx = {
      page,
      config,
      css,
      head,
      htmlAttrs,
      bodyPrepend,
      nav,
      title: page.title === config.site.title ? page.title : `${page.title} · ${config.site.title}`,
      toc: buildToc(page.html),
      urls: {
        home: config.site.base,
        current: withBase(config.site.base, route),
      },
    };

    const htmlDoc = opts.theme.render(ctx as never);
    await writePage(outAbs, route, htmlDoc, config.build.prettyUrls);
    pages.push(page);

    if (opts.verbose) console.log(`  ✓ ${route}`);
  }

  return { config, pages, outDir: outAbs, indexRoute: '/' };
}

// --- helpers ---------------------------------------------------------------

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

function routeFor(abs: string, srcAbs: string): { route: string; order: number } {
  const rel = path.relative(srcAbs, abs).replace(/\\/g, '/');
  const noExt = rel.replace(/\.[^.]+$/, '');
  const clean = noExt.replace(/(^|\/)index$/, (m: string) => (m === 'index' ? '' : '/'));
  const route = clean === '' ? '/' : `/${clean}`;
  return { route, order: 0 };
}

function orderRank(route: string): number {
  if (route === '/') return -1;
  return route.startsWith('/guide') ? 0 : 1;
}

function titleFromRoute(route: string): string {
  const seg = route.split('/').filter(Boolean).pop() ?? 'Document';
  return seg.charAt(0).toUpperCase() + seg.slice(1).replace(/[-_]/g, ' ');
}

function withBase(base: string, route: string): string {
  if (route === '/') return base;
  return `${base}${route.replace(/^\//, '')}`;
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

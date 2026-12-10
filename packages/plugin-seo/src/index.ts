/**
 * `@perfdocs/plugin-seo` — search/social metadata + machine-readable discovery files.
 *
 * A pure, dependency-free demonstration of layering rich behaviour entirely on top of the
 * hook surface: `html:head` (per-page meta), `build:end` (sitemap.xml + robots.txt). The core
 * never mentions SEO. Canonical/OG/robots all derive from `config.site.url`, so a site that
 * sets `url` gets full absolute metadata for free; one that doesn't degrades gracefully.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin, PageMeta, ResolvedConfig } from '@perfdocs/types';

export interface SeoOptions {
  /** `<title>` pattern, e.g. `"{title} — {site}"`. Defaults to the theme's own suffix. */
  titleTemplate?: string;
  /** Emit `<link rel="canonical">` + absolute `og:url`. Uses `config.site.url`. Default true. */
  canonical?: boolean;
  /** Default social image (URL or site-absolute path) when a page has no `image` frontmatter. */
  ogImage?: string;
  /** Twitter/X handle for `twitter:site`, e.g. `"@perfdocs"`. */
  twitter?: string;
  /** Write `sitemap.xml` from the built collection. Default true. */
  sitemap?: boolean;
  /** Write `robots.txt` allowing all crawlers and pointing at the sitemap. Default true. */
  robots?: boolean;
  /** Extra `robots.txt` disallow rules (site-absolute paths). */
  robotsDisallow?: string[];
}

const esc = (s: string): string =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

function origin(config: ResolvedConfig): string | undefined {
  const url = config.site.url;
  return url ? url.replace(/\/$/, '') : undefined;
}

function absUrl(config: ResolvedConfig, route: string): string | undefined {
  const o = origin(config);
  if (!o) return undefined;
  return `${o}${route === '/' ? '' : route}`;
}

/** Compose one page's `<head>` meta block. */
export function headTags(page: PageMeta, config: ResolvedConfig, opts: SeoOptions): string {
  const fm = page.frontmatter as Record<string, unknown>;
  const desc = (fm.description as string | undefined) ?? config.site.description;
  const out: string[] = [];

  if (desc) out.push(`<meta property="og:description" content="${esc(desc)}">`);
  out.push(`<meta property="og:title" content="${esc(page.title)}">`);
  out.push(`<meta property="og:type" content="article">`);
  out.push(`<meta property="og:site_name" content="${esc(config.site.title)}">`);

  const canonical = opts.canonical ? absUrl(config, page.route) : undefined;
  if (canonical) {
    out.push(`<meta property="og:url" content="${esc(canonical)}">`);
    out.push(`<link rel="canonical" href="${esc(canonical)}">`);
  }

  const image = (fm.image as string | undefined) ?? opts.ogImage;
  if (image) out.push(`<meta property="og:image" content="${esc(image)}">`);

  if (opts.twitter) {
    out.push('<meta name="twitter:card" content="summary_large_image">');
    out.push(`<meta name="twitter:site" content="${esc(opts.twitter)}">`);
  }
  return out.join('\n');
}

/** Build a sitemap.xml document for the given collection. */
export function buildSitemap(pages: PageMeta[], config: ResolvedConfig): string {
  const o = origin(config);
  const locs = pages
    .map((p) => {
      const loc = o ? `${o}${p.route === '/' ? '' : p.route}` : p.route;
      return `  <url><loc>${esc(loc)}</loc></url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locs}\n</urlset>\n`;
}

/** Build a robots.txt document. */
export function buildRobots(config: ResolvedConfig, opts: SeoOptions): string {
  const lines = ['User-agent: *'];
  for (const d of opts.robotsDisallow ?? []) lines.push(`Disallow: ${d}`);
  if (opts.robotsDisallow?.length) lines.push('Allow: /');
  const sm = origin(config) ? `${origin(config)}/sitemap.xml` : undefined;
  if (opts.sitemap !== false) lines.push('', sm ? `Sitemap: ${sm}` : 'Sitemap: /sitemap.xml');
  return lines.join('\n') + '\n';
}

export function seo(options: SeoOptions = {}): Plugin {
  const opts: SeoOptions = {
    canonical: options.canonical ?? true,
    sitemap: options.sitemap ?? true,
    robots: options.robots ?? true,
    ...options,
  };

  return {
    name: 'perfdocs:seo',
    setup({ hooks, config }) {
      // `html:head` payloads carry only the page; site-level config (url/title) comes from the
      // plugin's setup context and is captured here in the closure — no globals, no core edits.
      hooks.on('html:head', ({ page }) => headTags(page, config, opts));

      hooks.on('build:end', async ({ pages, outDir }) => {
        if (opts.sitemap !== false) {
          await writeFile(path.join(outDir, 'sitemap.xml'), buildSitemap(pages, config), 'utf8');
        }
        if (opts.robots !== false) {
          await writeFile(path.join(outDir, 'robots.txt'), buildRobots(config, opts), 'utf8');
        }
      });
    },
  };
}

export default seo;

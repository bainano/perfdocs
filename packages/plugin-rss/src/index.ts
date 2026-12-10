/**
 * `@perfdocs/plugin-rss` — RSS 2.0 discovery feed for the built collection.
 *
 * Pure `build:end` side-effect: nothing in the core knows about RSS. It turns the page
 * collection into `feed.xml` (or a custom name), reading per-item metadata from typed
 * frontmatter (`title`, `description`, `date`, `image`) — which is exactly the point of the
 * content-collections work in Stage 3.1.
 */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Plugin, PageMeta, ResolvedConfig } from '@perfdocs/types';

export interface RssOptions {
  /** Feed title. Defaults to `config.site.title`. */
  title?: string;
  /** Feed description. Defaults to `config.site.description`. */
  description?: string;
  /** Output filename within the build dir. Default `feed.xml`. */
  filename?: string;
  /** Cap the number of items (newest first after `sort`). Default 20. `0` = unlimited. */
  limit?: number;
  /** Only include pages whose frontmatter matches. Default: pages that declare a `date`. */
  filter?: (page: PageMeta) => boolean;
  /** Custom ordering; default newest-by-`date` descending. */
  sort?: (a: PageMeta, b: PageMeta) => number;
  /** Absolute origin override; defaults to `config.site.url`. */
  siteUrl?: string;
}

const CDATA = (s: string): string => `<![CDATA[${s.replace(/]]>/g, ']]&gt;')}]]>`;

const esc = (s: string): string =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

function origin(config: ResolvedConfig, override?: string): string | undefined {
  const url = override ?? config.site.url;
  return url ? url.replace(/\/$/, '') : undefined;
}

function pubDate(page: PageMeta): string | undefined {
  const raw = (page.frontmatter as Record<string, unknown>).date;
  if (!raw) return undefined;
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? undefined : d.toUTCString();
}

function itemXml(page: PageMeta, o: string): string {
  const fm = page.frontmatter as Record<string, unknown>;
  const link = `${o}${page.route === '/' ? '' : page.route}`;
  const parts = [
    '    <item>',
    `      <title>${esc(page.title)}</title>`,
    `      <link>${esc(link)}</link>`,
    `      <guid isPermaLink="true">${esc(link)}</guid>`,
  ];
  const desc = (fm.description as string | undefined) ?? '';
  if (desc) parts.push(`      <description>${CDATA(desc)}</description>`);
  const pd = pubDate(page);
  if (pd) parts.push(`      <pubDate>${pd}</pubDate>`);
  const image = fm.image as string | undefined;
  if (image) parts.push(`      <enclosure url="${esc(image)}" type="image/png" length="0"/>`);
  parts.push('    </item>');
  return parts.join('\n');
}

/** Build an RSS 2.0 document from the collection. Pure — easy to unit-test. */
export function buildFeed(
  pages: PageMeta[],
  config: ResolvedConfig,
  opts: RssOptions = {},
): string {
  const o = origin(config, opts.siteUrl) ?? '';
  const title = opts.title ?? config.site.title;
  const description = opts.description ?? config.site.description ?? '';
  const link = o || '/';

  const filter = opts.filter ?? ((p: PageMeta) => pubDate(p) !== undefined);
  let items = pages.filter(filter);
  const sort =
    opts.sort ??
    ((a: PageMeta, b: PageMeta) => {
      const da = Date.parse(pubDate(a) ?? '') || 0;
      const db = Date.parse(pubDate(b) ?? '') || 0;
      return db - da;
    });
  items = [...items].sort(sort);
  if (opts.limit && opts.limit > 0) items = items.slice(0, opts.limit);

  const body = items.map((p) => itemXml(p, o)).join('\n');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${esc(title)}</title>`,
    `    <link>${esc(link)}</link>`,
    `    <description>${CDATA(description)}</description>`,
    '    <language>en</language>',
    body,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

export function rss(options: RssOptions = {}): Plugin {
  const filename = options.filename ?? 'feed.xml';
  return {
    name: 'perfdocs:rss',
    setup({ hooks, config }) {
      // Advertise the feed for feed-readers / browsers.
      hooks.on('html:head', () => {
        const o = origin(config, options.siteUrl);
        const href = o ? `${o}/${filename}` : `/${filename}`;
        return `<link rel="alternate" type="application/rss+xml" title="${esc(options.title ?? config.site.title)}" href="${esc(href)}">`;
      });

      hooks.on('build:end', async ({ pages, outDir }) => {
        await writeFile(path.join(outDir, filename), buildFeed(pages, config, options), 'utf8');
      });
    },
  };
}

export default rss;

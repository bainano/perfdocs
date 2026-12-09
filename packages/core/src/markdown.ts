import { marked } from 'marked';
import type { MarkdownConfig } from './types.ts';

/**
 * Markdown → HTML.
 *
 * Stage 1 uses `marked` for a dependable, dependency-light baseline. The function
 * boundary is intentionally narrow (`(raw, config) -> html`) because Stage 2 swaps the
 * internals to a `unified`/`remark`/`rehype` AST pipeline so plugins can transform the
 * tree — WITHOUT changing this public signature. Callers never assume an engine.
 */
export async function renderMarkdown(raw: string, config: MarkdownConfig): Promise<string> {
  marked.setOptions({
    gfm: config.gfm ?? true,
    // Breaks <br> off by default; docs authors expect soft line breaks to be paragraphs.
    breaks: false,
  });

  const html = await marked.parse(raw, (config.options ?? {}) as object);
  return config.headingAnchors === false ? html : addHeadingAnchors(html);
}

/**
 * Give every heading a stable id + a hover self-link, enabling deep links like
 * `/guide/theming#colors`. Deterministic slug from the visible text.
 */
export function addHeadingAnchors(html: string): string {
  const used = new Set<string>();
  return html.replace(
    /<h([2-4])(?:\s[^>]*)?>(.*?)<\/h\1>/gs,
    (full, level: string, inner: string) => {
      const text = inner.replace(/<[^>]+>/g, '').trim();
      let slug = slugify(text);
      if (used.has(slug)) slug = `${slug}-${count(used, slug)}`;
      used.add(slug);
      const plain = text.replace(/"/g, '&quot;');
      return (
        `<h${level} id="${slug}" class="pd-h">` +
        `<a class="pd-h-anchor" href="#${slug}" aria-label="Link to ${plain}">#</a>${inner}</h${level}>`
      );
    },
  );
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-') || 'section'
  );
}

function count(set: Set<string>, base: string): number {
  let n = 2;
  while (set.has(`${base}-${n}`)) n++;
  return n;
}

/** Extract the first h1 as a page title (fallback supplied by caller). */
export function extractTitle(html: string, fallback: string): string {
  const m = html.match(/<h1(?:\s[^>]*)?>(.*?)<\/h1>/is);
  if (!m) return fallback;
  return (m[1] ?? '').replace(/<[^>]+>/g, '').trim() || fallback;
}

/**
 * Split a leading YAML-ish frontmatter block from the markdown body.
 *
 * Stage 1 supports the common flat `key: value` shape (scalars + simple strings). The
 * real YAML parser lands in Stage 2 with the remark pipeline; the return shape here is
 * already the final one so callers/plugins won't change.
 */
export function splitFrontmatter(raw: string): { data: Record<string, unknown>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  if (!match) return { data: {}, body: raw };

  const data: Record<string, unknown> = {};
  for (const line of (match[1] ?? '').split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim());
    if (!kv) continue;
    const key = kv[1]!;
    const value = (kv[2] ?? '').trim().replace(/^['"]|['"]$/g, '');
    data[key] = value;
  }
  return { data, body: raw.slice(match[0].length) };
}

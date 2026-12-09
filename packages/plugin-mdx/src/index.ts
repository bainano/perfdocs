/**
 * `@perfdocs/plugin-mdx` — the AST content pipeline.
 *
 * Flagship proof of the plugin architecture: a whole Markdown renderer is built out-of-tree
 * and swapped in through a single `markdown:render` hook. The core never imports unified/remark;
 * it only sees `(raw) -> html`.
 *
 * Adds over the built-in `marked` fallback:
 *   • GFM (tables, task lists, strikethrough, autolinks)
 *   • Directives / containers:  `::: tip …` (VitePress-style) or `:::tip[Title]` (native)
 *       → `<div class="pd-callout tip">`
 *   • Stable heading ids (rehype-slug) + hover self-anchor links
 *   • A real mdast→hast tree, so future plugins (code groups, embeds, MDX/JSX, search) compose.
 */
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkDirective from 'remark-directive';
import remarkRehype from 'remark-rehype';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import { visit } from 'unist-util-visit';
import { toString } from 'mdast-util-to-string';
import type { Plugin } from '@perfdocs/core';

export interface MdxOptions {
  /** GitHub-flavored Markdown. Default true. */
  gfm?: boolean;
  /** Enable `::: container` directives. Default true. */
  containers?: boolean;
  /** Add hover self-links to headings. Default true. */
  headingAnchors?: boolean;
}

const CALLOUT_TITLES: Record<string, string> = {
  note: 'Note',
  tip: 'Tip',
  info: 'Info',
  warning: 'Warning',
  danger: 'Danger',
  caution: 'Caution',
};

/**
 * Minimal processor shape. unified's generics track the tree type per stage (mdast→hast), and
 * the tree type changes halfway through a conditionally-assembled chain. We pin the runtime
 * behavior (correct) and keep the boundary type simple, rather than fight the phantom generic.
 */
interface StringProcessor {
  process(value: string): Promise<{ toString(): string }>;
}

function buildProcessor(o: Required<MdxOptions>): StringProcessor {
  const p = unified() as unknown as { use(plugin: unknown, opts?: unknown): typeof p };
  p.use(remarkParse);
  if (o.gfm) p.use(remarkGfm);
  if (o.containers) p.use(remarkDirective);
  p.use(remarkRehype, {
    allowDangerousHtml: true,
    handlers: { containerDirective: containerHandler },
  });
  p.use(rehypeSlug);
  if (o.headingAnchors) p.use(rehypeHeadingAnchors);
  p.use(rehypeStringify, { allowDangerousHtml: true });
  return p as unknown as StringProcessor;
}

/**
 * Accept the widely-loved VitePress/Docusaurus form `::: tip Custom title` and rewrite it to
 * remark-directive's native `:::tip[Custom title]`, so authors keep the familiar syntax.
 *
 * Fence-aware: lines inside ``` / ~~~ code blocks are untouched, so documenting directive syntax
 * literally never gets rewritten. Closing delimiters (`:::`) and native forms (`:::tip`,
 * `:::tip[x]`) pass through unchanged.
 */
export function normalizeContainers(src: string): string {
  const lines = src.split(/\r?\n/);
  let fenceChar: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';

    const fence = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      const marker = (fence[1] ?? '```')[0] ?? '`';
      if (!fenceChar) fenceChar = marker;
      else if (marker === fenceChar) fenceChar = null;
      continue;
    }
    if (fenceChar) continue;

    const m = /^(:{3,})\s*([A-Za-z][A-Za-z0-9_-]*)(?:\s+(\S.*?))?\s*$/.exec(line);
    if (m) {
      const colons = m[1] as string;
      const name = m[2] as string;
      const label = m[3];
      lines[i] = label ? `${colons}${name}[${label}]` : `${colons}${name}`;
    }
  }
  return lines.join('\n');
}

/**
 * remark-directive `containerDirective` → <div class="pd-callout <type>">.
 * Handles both native bracket labels and, after normalizeContainers, VitePress-style titles.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function containerHandler(state: any, node: any): any {
  const type = String(node.name ?? 'note').toLowerCase();
  const children: unknown[] = Array.isArray(node.children) ? node.children : [];

  // remark-directive stores the `[label]` as a leading paragraph flagged directiveLabel.
  let title = CALLOUT_TITLES[type] ?? titleCase(type);
  let body: unknown[] = children;
  const first = children[0] as { type?: string; data?: { directiveLabel?: boolean } } | undefined;
  if (first && first.type === 'paragraph' && first.data?.directiveLabel) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    title = toString(first as any).trim() || title;
    body = children.slice(1);
  }

  const titleNode = {
    type: 'element',
    tagName: 'div',
    properties: { className: ['pd-callout-title'] },
    children: [{ type: 'text', value: title }],
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const content = state.all({ type: 'root', children: body }) as any[];

  return {
    type: 'element',
    tagName: 'div',
    properties: { className: ['pd-callout', type] },
    children: [titleNode, ...content],
  };
}

/** Wrap heading content with a leading hover anchor (matches theme `.pd-h-anchor`). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function rehypeHeadingAnchors(): any {
  return (tree: unknown): void => {
    visit(
      tree as never,
      'element',
      (node: { tagName?: string; properties?: Record<string, unknown>; children?: unknown[] }) => {
        if (node.tagName && /^h[1-4]$/.test(node.tagName)) {
          const id = node.properties?.id;
          if (typeof id === 'string' && id) {
            node.children = [
              {
                type: 'element',
                tagName: 'a',
                properties: { href: `#${id}`, className: ['pd-h-anchor'], 'aria-hidden': 'true' },
                children: [{ type: 'text', value: '#' }],
              },
              ...(node.children ?? []),
            ];
          }
        }
      },
    );
  };
}

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Create the content-pipeline plugin.
 *   import { mdx } from '@perfdocs/plugin-mdx';
 *   plugins: [mdx()]
 */
export function mdx(options: MdxOptions = {}): Plugin {
  const opts: Required<MdxOptions> = {
    gfm: options.gfm ?? true,
    containers: options.containers ?? true,
    headingAnchors: options.headingAnchors ?? true,
  };

  return {
    name: 'perfdocs:mdx',
    setup({ hooks }) {
      hooks.on('markdown:render', async ({ raw }) => {
        const input = opts.containers ? normalizeContainers(raw) : raw;
        const file = await buildProcessor(opts).process(input);
        return String(file);
      });
    },
  };
}

export default mdx;

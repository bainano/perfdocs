/**
 * `@perfdocs/plugin-analytics` — the simplest useful plugin, and an honest demo of `slot:fill`.
 *
 * It injects a `defer`red analytics snippet into `body:end` so it never blocks paint. Support is
 * intentionally provider-agnostic: declare a `src` + attributes (covers Plausible, Umami, GoatCounter)
 * or a raw `snippet` for GA4/custom code. No core change, no dependency.
 */
import type { Plugin } from '@perfdocs/types';

export interface AnalyticsOptions {
  /** Analytics script URL, e.g. `https://plausible.io/js/script.js` or `https://umami.example/script.js`. */
  src?: string;
  /** Attributes to place on the injected `<script>` (e.g. `{ 'data-domain': 'x.dev' }`). */
  attrs?: Record<string, string>;
  /** Full raw HTML override — use for GA4 or anything not expressible as a single `<script src>`. */
  snippet?: string;
  /** Which slot to target. Default `body:end`. */
  slot?: string;
}

const escapeAttr = (s: string): string =>
  String(s).replace(/[&"]/g, (c) => ({ '&': '&amp;', '"': '&quot;' })[c] ?? c);

/** Pure, testable: build the markup to inject (or '' for nothing). */
export function analyticsSnippet(opts: AnalyticsOptions): string {
  if (opts.snippet) return opts.snippet;
  if (!opts.src) return '';
  const attrs = Object.entries(opts.attrs ?? {})
    .map(([k, v]) => ` ${k}="${escapeAttr(v)}"`)
    .join('');
  return `<script defer src="${escapeAttr(opts.src)}"${attrs}></script>`;
}

export function analytics(options: AnalyticsOptions): Plugin {
  const slot = options.slot ?? 'body:end';
  const markup = analyticsSnippet(options);
  return {
    name: 'perfdocs:analytics',
    setup({ hooks }) {
      if (!markup) {
        hooks.on('build:start', () => {
          console.warn('[perfdocs:analytics] no `src` or `snippet` configured — plugin is inert.');
        });
        return;
      }
      hooks.on('slot:fill', ({ slot: name }) => (name === slot ? markup : undefined));
    },
  };
}

export default analytics;

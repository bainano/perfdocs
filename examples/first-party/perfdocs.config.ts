import { defineConfig } from '@perfdocs/core';
import { mdx } from '@perfdocs/plugin-mdx';
import { seo } from '@perfdocs/plugin-seo';
import { rss } from '@perfdocs/plugin-rss';
import { search } from '@perfdocs/plugin-search';
import { tabs } from '@perfdocs/plugin-tabs';
import { analytics } from '@perfdocs/plugin-analytics';

/**
 * The first-party plugin suite, wired together through hooks alone — no core edits.
 * It also turns on asset externalization + a CSP to exercise the Stage 4 CSP milestone:
 * the composed stylesheet is emitted once to `assets/perfdocs.css` and linked, not inlined.
 */
export default defineConfig({
  site: {
    title: 'First-Party Plugins',
    url: 'https://perfdocs.example',
    description: 'Official PerfDocs plugins, demonstrated end-to-end.',
  },
  theme: { layout: 'docs' },
  build: {
    inlineAssets: false,
    // Strict CSP with NO 'unsafe-inline': every inline <style>/<script> is extracted to a hashed
    // file under assets/ at write time, so styles/scripts resolve from 'self' (+ plausible.io).
    csp: "default-src 'self'; style-src 'self'; script-src 'self' https://plausible.io; connect-src 'self'; img-src 'self' data:; font-src 'self'",
  },
  plugins: [
    mdx(),
    seo({ ogImage: 'https://perfdocs.example/og.png', twitter: '@perfdocs' }),
    rss({ title: 'First-Party Plugins Feed' }),
    search({ placeholder: 'Search docs (Ctrl/⌘ K)' }),
    tabs(),
    analytics({
      src: 'https://plausible.io/js/script.js',
      attrs: { 'data-domain': 'perfdocs.example' },
    }),
  ],
});

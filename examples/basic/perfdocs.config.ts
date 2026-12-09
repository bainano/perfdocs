import { defineConfig, type Plugin, type PageMeta } from '@perfdocs/core';
import { mdx } from '@perfdocs/plugin-mdx';

/**
 * Example PerfDocs config.
 *
 * This file shows the three independent ways to customize a site WITHOUT editing the
 * core engine or the theme source:
 *   1. theme.tokens / theme.schemes  → re-skin via design tokens
 *   2. theme.css                      → add your own stylesheet
 *   3. plugins                        → hook the pipeline at runtime
 */

// --- Plugin 1: emoji shortcuts (markdown:transform waterfall) --------------
const EMOJI: Record<string, string> = {
  '🚀': 'rocket',
  '✨': 'sparkles',
  '🎨': 'art',
  '🔌': 'plug',
  '⚡': 'zap',
  '📦': 'package',
};
function emojiShortcut(): Plugin {
  return {
    name: 'example:emoji',
    setup({ hooks }) {
      hooks.on('markdown:transform', ({ raw }) => {
        let out = raw;
        for (const [glyph, key] of Object.entries(EMOJI)) {
          out = out.split(`:${key}:`).join(glyph);
        }
        return out;
      });
    },
  };
}

// --- Plugin 2: SEO + generator badge (html:head collect + html:attrs merge) --
function seoHead(): Plugin {
  return {
    name: 'example:seo',
    setup({ hooks }) {
      hooks.on('html:head', ({ page }: { page: PageMeta }) => {
        const desc = encodeURIComponent('');
        return [
          '<meta name="generator" content="PerfDocs">',
          `<meta property="og:title" content="${page.title}">`,
          `<meta property="og:description" content="${desc}">`,
          '<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>📘</text></svg>">',
        ].join('\n');
      });
      hooks.on('html:attrs', () => ({ 'data-generator': 'perfdocs' }));
    },
  };
}

export default defineConfig({
  site: {
    title: 'PerfDocs',
    description: 'A lightweight, highly customizable, extensible docs tool.',
    base: '/',
    nav: [
      { text: 'Getting started', link: '/guide/getting-started' },
      { text: 'Theming', link: '/guide/theming' },
    ],
    footer: 'PerfDocs example site — MIT licensed.',
  },
  theme: {
    layout: 'docs',
    // (1) re-skin with tokens — overrides the theme's defaults, light + dark independently:
    tokens: {
      '--pd-brand': '#6d5efc',
      '--pd-accent': '#f59e0b',
      '--pd-radius': '14px',
    },
    schemes: {
      dark: { '--pd-brand': '#8b7dff' },
    },
    // (2) additive stylesheet — purely for beautification, never touches core/theme:
    css: ['./theme/custom.css'],
  },
  markdown: { gfm: true, headingAnchors: true },
  build: { srcDir: 'docs', outDir: 'dist', prettyUrls: true },
  // i18n scaffold: `en` at the root, `zh` under /zh/. UI strings come from `messages`.
  i18n: {
    defaultLocale: 'en',
    rootLocale: 'en',
    locales: ['en', 'zh'],
    messages: {
      zh: { docs: '文档', onThisPage: '本页目录', introduction: '简介' },
    },
  },
  // (3) runtime extension:
  //   mdx() replaces the built-in renderer with the unified/remark/rehype AST pipeline.
  plugins: [mdx(), emojiShortcut(), seoHead()],
});

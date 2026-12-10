import { defineConfig } from '@perfdocs/core';
import { mdx } from '@perfdocs/plugin-mdx';
import { seo } from '@perfdocs/plugin-seo';
import { rss } from '@perfdocs/plugin-rss';
import { search } from '@perfdocs/plugin-search';
import { tabs } from '@perfdocs/plugin-tabs';

/**
 * PerfDocs' own website — built by PerfDocs. This is the dogfood proof: the tool that solves
 * "rebuilding docs for every project" uses itself for its docs, wiki and knowledge base.
 *
 * `base` is set to the GitHub Pages project path (`/perfdocs/`) so the built site deploys under
 * https://bainano.github.io/perfdocs/ without any other change.
 */
export default defineConfig({
  site: {
    title: 'PerfDocs',
    description: 'A lightweight, highly customizable, extensible open-source documentation tool.',
    url: 'https://bainano.github.io',
    base: '/perfdocs/',
    navFrom: 'frontmatter',
    footer: 'Released under the MIT License · PerfDocs',
  },
  theme: {
    layout: 'docs',
    tokens: {
      '--pd-brand': '#6d5efc',
    },
  },
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'zh'],
    messages: {
      zh: { docs: '文档', onThisPage: '本页目录', introduction: '简介', toggleScheme: '切换配色' },
    },
  },
  plugins: [mdx(), seo({ twitter: '@perfdocs' }), rss(), search(), tabs()],
});

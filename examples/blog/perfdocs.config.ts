import { defineConfig } from '@perfdocs/core';
import { mdx } from '@perfdocs/plugin-mdx';
import { seo } from '@perfdocs/plugin-seo';
import { rss } from '@perfdocs/plugin-rss';
import { search } from '@perfdocs/plugin-search';

/**
 * A realistic blog built purely from PerfDocs content collections: every post is a Markdown file
 * with typed frontmatter (`date`, `description`, `tags`, `order`), RSS and SEO come from plugins,
 * and a `draft: true` post proves the build skips it.
 */
export default defineConfig({
  site: {
    title: 'Field Notes',
    url: 'https://notes.example',
    description: 'Dispatches from building PerfDocs.',
    navFrom: 'frontmatter',
    footer: '© Field Notes · built with PerfDocs',
  },
  theme: { layout: 'docs' },
  plugins: [mdx(), seo(), rss({ title: 'Field Notes' }), search()],
});

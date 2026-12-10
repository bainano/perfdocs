import { describe, it, expect } from 'vitest';
import { buildSitemap, buildRobots, headTags } from '../src/index.ts';
import type { PageMeta, ResolvedConfig } from '@perfdocs/types';

const config = {
  site: { title: 'Docs', url: 'https://x.dev/', base: '/' },
} as unknown as ResolvedConfig;

const page: PageMeta = {
  srcPath: 'docs/a.md',
  route: '/a',
  title: 'Alpha',
  raw: '',
  html: '<p>hello</p>',
  frontmatter: { description: 'Alpha page', image: '/a.png' },
};

describe('plugin-seo', () => {
  it('emits canonical + OG + twitter head tags', () => {
    const html = headTags(page, config, { twitter: '@x', ogImage: '/og.png', canonical: true });
    expect(html).toContain('<link rel="canonical" href="https://x.dev/a">');
    expect(html).toContain('<meta property="og:url" content="https://x.dev/a">');
    expect(html).toContain('content="Alpha page"');
    expect(html).toContain('<meta name="twitter:site" content="@x">');
  });

  it('builds sitemap.xml with absolute URLs', () => {
    const xml = buildSitemap([page], config);
    expect(xml).toContain('<loc>https://x.dev/a</loc>');
    expect(xml).toContain('sitemaps.org');
  });

  it('builds robots.txt with a sitemap line', () => {
    const txt = buildRobots(config, { robotsDisallow: ['/private'] });
    expect(txt).toContain('User-agent: *');
    expect(txt).toContain('Disallow: /private');
    expect(txt).toContain('Sitemap: https://x.dev/sitemap.xml');
  });
});

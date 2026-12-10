import { describe, it, expect } from 'vitest';
import { buildFeed } from '../src/index.ts';
import type { PageMeta, ResolvedConfig } from '@perfdocs/types';

const config = { site: { title: 'Docs', url: 'https://x.dev' } } as unknown as ResolvedConfig;

const p = (route: string, title: string, date?: string): PageMeta => ({
  srcPath: `docs${route}.md`,
  route,
  title,
  raw: '',
  html: '',
  frontmatter: date ? { date, description: `${title} body` } : {},
});

describe('plugin-rss', () => {
  it('includes only dated pages, newest first', () => {
    const xml = buildFeed(
      [p('/a', 'Old', '2026-01-01'), p('/b', 'New', '2026-06-01'), p('/c', 'No date')],
      config,
    );
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain('New');
    expect(xml).toContain('Old');
    expect(xml).not.toContain('No date');
    expect(xml.indexOf('New')).toBeLessThan(xml.indexOf('Old'));
    expect(xml).toContain('<guid isPermaLink="true">https://x.dev/b</guid>');
  });

  it('respects the limit option', () => {
    const xml = buildFeed(
      [p('/a', 'A', '2026-03-01'), p('/b', 'B', '2026-02-01'), p('/c', 'C', '2026-01-01')],
      config,
      { limit: 2 },
    );
    expect(xml).toContain('B');
    expect(xml).not.toContain('<title>C</title>');
  });
});

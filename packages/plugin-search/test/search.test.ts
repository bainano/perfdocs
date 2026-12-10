import { describe, it, expect } from 'vitest';
import { buildIndex, toText, tokenize } from '../src/index.ts';
import type { PageMeta } from '@perfdocs/types';

const page = (route: string, title: string, html: string): PageMeta => ({
  srcPath: `docs${route}.md`,
  route,
  title,
  raw: '',
  html,
  frontmatter: {},
});

describe('plugin-search', () => {
  it('strips tags and decodes entities', () => {
    expect(toText('<p>a &amp; b &lt; c</p>')).toBe('a & b < c');
  });

  it('tokenizes without stopwords and short tokens', () => {
    expect(tokenize('The quick foxes run', new Set(['the']))).toEqual(['quick', 'foxes', 'run']);
  });

  it('builds an inverted index with title weighting', () => {
    const idx = buildIndex([
      page('/a', 'Alpha', '<p>alpha beta gamma</p>'),
      page('/b', 'Beta', '<p>only beta here</p>'),
    ]);
    expect(idx.docs).toHaveLength(2);
    // 'alpha' appears only in doc 0; 'beta' in both.
    expect(idx.postings['alpha']?.map((x) => x[0])).toEqual([0]);
    const betaDocs = (idx.postings['beta'] ?? []).map((x) => x[0]).sort();
    expect(betaDocs).toEqual([0, 1]);
    // title doubled → alpha's tf (title x2 + body x1) should beat its body-only mentions elsewhere.
    const alphaTf = idx.postings['alpha']?.find((x) => x[0] === 0)?.[1];
    expect(alphaTf).toBeGreaterThanOrEqual(3);
  });
});

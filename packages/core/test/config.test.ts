import { describe, it, expect } from 'vitest';
import { normalizeBase, mergeConfig } from '../src/config.ts';

describe('normalizeBase', () => {
  it('keeps root as /', () => {
    expect(normalizeBase('')).toBe('/');
    expect(normalizeBase('/')).toBe('/');
  });
  it('adds leading and trailing slashes', () => {
    expect(normalizeBase('perfdocs')).toBe('/perfdocs/');
    expect(normalizeBase('/perfdocs')).toBe('/perfdocs/');
    expect(normalizeBase('/perfdocs/')).toBe('/perfdocs/');
  });
});

describe('mergeConfig — single normalization point', () => {
  it('applies build defaults and normalizes base', () => {
    const c = mergeConfig('/root', '/root/perfdocs.config.ts', {
      site: { title: 'T', base: 'sub' },
    });
    expect(c.site.title).toBe('T');
    expect(c.site.base).toBe('/sub/');
    expect(c.build.srcDir).toBe('docs');
    expect(c.build.outDir).toBe('dist');
    expect(c.build.prettyUrls).toBe(true);
    expect(c.build.extensions).toEqual(['.md']);
    expect(c.plugins).toEqual([]);
  });
});

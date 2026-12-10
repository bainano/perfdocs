import { describe, it, expect } from 'vitest';
import { parseFrontmatter, FrontmatterError } from '../src/frontmatter.ts';

describe('parseFrontmatter — content collections', () => {
  it('accepts known keys and PRESERVES author-defined extras', () => {
    const fm = parseFrontmatter(
      { title: 'Guide', order: 2, draft: false, layout: 'docs', myCustom: 'kept' },
      'docs/g.md',
    );
    expect(fm.title).toBe('Guide');
    expect(fm.order).toBe(2);
    expect(fm.myCustom).toBe('kept');
  });

  it('rejects a wrong-typed known key with a precise path', () => {
    try {
      parseFrontmatter({ order: 'not-a-number' }, 'docs/bad.md');
      expect.unreachable('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(FrontmatterError);
      const err = e as FrontmatterError;
      expect(err.srcPath).toBe('docs/bad.md');
      expect(err.issues.some((i) => i.key === 'order')).toBe(true);
    }
  });

  it('rejects an unknown layout value (picklist)', () => {
    expect(() => parseFrontmatter({ layout: 'sideways' }, 'docs/l.md')).toThrow(FrontmatterError);
  });
});

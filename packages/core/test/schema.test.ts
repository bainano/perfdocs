import { describe, it, expect } from 'vitest';
import { assertValidConfig, ConfigValidationError } from '../src/schema.ts';

describe('assertValidConfig — path-annotated config gate', () => {
  it('accepts a fully valid declarative config', () => {
    expect(() =>
      assertValidConfig(
        {
          site: { title: 'Docs', url: 'https://x.dev', navFrom: 'frontmatter' },
          theme: { layout: 'docs', tokens: { '--brand': '#fff' } },
          build: { prettyUrls: true },
          plugins: [{ name: 'p' }],
        },
        'perfdocs.config.ts',
      ),
    ).not.toThrow();
  });

  it('reports a typo key with its exact path', () => {
    try {
      assertValidConfig({ site: { titl: 'oops' } }, 'c.ts');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ConfigValidationError);
      const err = e as ConfigValidationError;
      expect(err.issues.some((i) => i.path === 'site.titl')).toBe(true);
    }
  });

  it('rejects a malformed URL and a wrong navFrom enum', () => {
    const err = capture(() => assertValidConfig({ site: { url: 'nope' } }, 'c.ts'));
    expect(err!.issues.some((i) => i.path === 'site.url')).toBe(true);
    const err2 = capture(() => assertValidConfig({ site: { navFrom: 'magic' } }, 'c.ts'));
    expect(err2!.issues.some((i) => i.path === 'site.navFrom')).toBe(true);
  });
});

function capture(fn: () => void): ConfigValidationError | null {
  try {
    fn();
    return null;
  } catch (e) {
    return e as ConfigValidationError;
  }
}

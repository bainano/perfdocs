import { describe, it, expect } from 'vitest';
import { analyticsSnippet } from '../src/index.ts';

describe('plugin-analytics', () => {
  it('renders a deferred script with attributes', () => {
    const html = analyticsSnippet({
      src: 'https://plausible.io/js/script.js',
      attrs: { 'data-domain': 'x.dev' },
    });
    expect(html).toBe(
      '<script defer src="https://plausible.io/js/script.js" data-domain="x.dev"></script>',
    );
  });

  it('honors a raw snippet override', () => {
    expect(analyticsSnippet({ snippet: '<script>gtag()</script>' })).toBe(
      '<script>gtag()</script>',
    );
  });

  it('returns empty when nothing is configured', () => {
    expect(analyticsSnippet({})).toBe('');
  });
});

import { describe, it, expect } from 'vitest';
import {
  parseScalar,
  splitFrontmatter,
  slugify,
  addHeadingAnchors,
  extractTitle,
} from '../src/markdown.ts';

describe('parseScalar — YAML scalar coercion', () => {
  it('coerces booleans (several spellings)', () => {
    expect(parseScalar('true')).toBe(true);
    expect(parseScalar('yes')).toBe(true);
    expect(parseScalar('false')).toBe(false);
    expect(parseScalar('no')).toBe(false);
  });
  it('coerces integers and floats', () => {
    expect(parseScalar('2')).toBe(2);
    expect(parseScalar('-7')).toBe(-7);
    expect(parseScalar('1.5')).toBe(1.5);
  });
  it('parses inline arrays recursively', () => {
    expect(parseScalar('[a, b, "c"]')).toEqual(['a', 'b', 'c']);
    expect(parseScalar('[]')).toEqual([]);
  });
  it('strips matching quotes, leaves plain text', () => {
    expect(parseScalar('"hello"')).toBe('hello');
    expect(parseScalar("'hi'")).toBe('hi');
    expect(parseScalar('Getting Started')).toBe('Getting Started');
  });
});

describe('splitFrontmatter', () => {
  it('separates a leading --- block and coerces values', () => {
    const raw = `---\ntitle: Hello\norder: 3\ndraft: true\n---\n# Body\n`;
    const { data, body } = splitFrontmatter(raw);
    expect(data).toEqual({ title: 'Hello', order: 3, draft: true });
    expect(body.trim().startsWith('# Body')).toBe(true);
  });
  it('returns everything as body when no frontmatter', () => {
    const raw = '# Just a doc\n';
    const { data, body } = splitFrontmatter(raw);
    expect(data).toEqual({});
    expect(body).toBe(raw);
  });
});

describe('slugify / headings / title', () => {
  it('slugifies unicode-friendly', () => {
    expect(slugify('Hello, World!')).toBe('hello-world');
    expect(slugify('  Multiple   Spaces ')).toBe('multiple-spaces');
  });
  it('adds stable ids + self-links, disambiguating repeats', () => {
    const html = '<h2>Intro</h2><p>x</p><h2>Intro</h2>';
    const out = addHeadingAnchors(html);
    expect(out).toContain('id="intro"');
    expect(out).toContain('id="intro-2"');
    expect(out).toContain('class="pd-h-anchor"');
  });
  it('extracts the first h1 as title', () => {
    expect(extractTitle('<h1>Real</h1><h1>Later</h1>', 'fb')).toBe('Real');
    expect(extractTitle('<p>no heading</p>', 'fb')).toBe('fb');
  });
});

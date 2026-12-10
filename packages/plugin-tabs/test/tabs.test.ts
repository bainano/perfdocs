import { describe, it, expect } from 'vitest';
import { parseTabsGroup, transformTabs } from '../src/index.ts';

const fakeRender = async (md: string): string => `<p>${md.replace(/\n/g, ' ')}</p>`;

describe('plugin-tabs', () => {
  it('parses a :::tabs group into labeled segments', () => {
    const lines = [':::tab npm', '`npm i x`', ':::tab pnpm', '`pnpm i x`', ':::'];
    const { tabs, next } = parseTabsGroup(lines, 0);
    expect(tabs.map((t) => t.label)).toEqual(['npm', 'pnpm']);
    expect(tabs[0]?.body).toBe('`npm i x`');
    expect(next).toBe(lines.length); // consumed through the closing :::
  });

  it('is fence-aware: a ::: inside a code block does not end the group', () => {
    const lines = [':::tab a', '```', ':::', '```', ':::tab b', 'hi', ':::'];
    const { tabs } = parseTabsGroup(lines, 0);
    expect(tabs.map((t) => t.label)).toEqual(['a', 'b']);
    expect(tabs[0]?.body).toContain('```');
  });

  it('renders each tab body through the provided renderer', async () => {
    const src = [
      '# T',
      ':::tabs',
      ':::tab one',
      'hello',
      ':::tab two',
      'world',
      ':::',
      'after',
    ].join('\n');
    const out = await transformTabs(src, fakeRender);
    expect(out).toContain('data-pd-tabs');
    expect(out).toContain('class="pd-tabpanel is-active" role="tabpanel" data-panel="0"');
    expect(out).toContain('<p>hello</p>');
    expect(out).toContain('<p>world</p>');
    // surrounding content preserved
    expect(out).toContain('# T');
    expect(out).toContain('after');
    // no leftover directive delimiters
    expect(out).not.toContain(':::');
  });
});

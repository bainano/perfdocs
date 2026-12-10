import { describe, it, expect, beforeAll } from 'vitest';
import { mkdtemp, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from '../src/build.ts';
import type { Plugin, ThemeModule, RenderContext } from '@perfdocs/types';

/** A tiny theme that echoes the parts of RenderContext we care about asserting on. */
const theme: ThemeModule = {
  name: 'test-theme',
  css: () => ':root{--pd-test:1}',
  render(ctx: RenderContext) {
    const attrs = Object.entries(ctx.htmlAttrs)
      .map(([k, v]) => `${k}="${v}"`)
      .join(' ');
    return [
      `<html ${attrs}>`,
      `<head><title>${ctx.title}</title>${ctx.head}${
        ctx.assets?.cssHref
          ? `<link rel="stylesheet" href="${ctx.assets.cssHref}">`
          : `<style>${ctx.css}</style>`
      }</head>`,
      `<body>${ctx.bodyPrepend}`,
      `<!--slot:content:start-->${ctx.slots['content:start'] ?? ''}`,
      `<main>${ctx.page.html}</main>`,
      `${ctx.slots['content:end'] ?? ''}<!--slot:content:end-->`,
      `<nav>${ctx.nav.map((n) => n.text).join('|')}</nav>`,
      '</body></html>',
    ].join('');
  },
};

const injectHead: Plugin = {
  name: 'inject-head',
  setup(c) {
    c.hooks.on('html:head', () => '<meta name="x-test" content="injected">');
    c.hooks.on('html:attrs', () => ({ 'data-generator': 'test' }));
  },
};

const fillSlot: Plugin = {
  name: 'fill-slot',
  setup(c) {
    c.hooks.on('slot:fill', ({ slot }) =>
      slot === 'content:end' ? '<aside class="fb">Feedback</aside>' : undefined,
    );
  },
};

let root: string;

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'perfdocs-build-'));
  await mkdir(path.join(root, 'docs', 'guide'), { recursive: true });
  await writeFile(path.join(root, 'docs', 'index.md'), '---\ntitle: Home\n---\n# Home\n');
  await writeFile(
    path.join(root, 'docs', 'guide', 'x.md'),
    '---\ntitle: Alpha\norder: 1\n---\n# Alpha\n',
  );
  await writeFile(
    path.join(root, 'docs', 'guide', 'y.md'),
    '---\ntitle: Bravo\norder: 9\n---\n# Bravo\n',
  );
  await writeFile(
    path.join(root, 'docs', 'secret.md'),
    '---\ntitle: Secret\ndraft: true\n---\n# Secret\n',
  );
});

describe('build — end-to-end output contract', () => {
  it('skips drafts, emits pretty URLs, and returns the built pages', async () => {
    const result = await build({
      root,
      theme,
      inline: {
        site: { title: 'Fixture', navFrom: 'frontmatter' },
        plugins: [injectHead, fillSlot],
      },
    });

    const routes = result.pages.map((p) => p.route).sort();
    expect(routes).toEqual(['/', '/guide/x', '/guide/y']);
    expect(routes).not.toContain('/secret');

    // Pretty URLs.
    expect(existsSync(path.join(result.outDir, 'index.html'))).toBe(true);
    expect(existsSync(path.join(result.outDir, 'guide', 'x', 'index.html'))).toBe(true);
    expect(existsSync(path.join(result.outDir, 'secret.html'))).toBe(false);
    expect(existsSync(path.join(result.outDir, 'secret', 'index.html'))).toBe(false);
  });

  it('wires plugin hooks + slots + attrs + nav ordering into the HTML', async () => {
    const result = await build({
      root,
      theme,
      inline: {
        site: { title: 'Fixture', navFrom: 'frontmatter' },
        plugins: [injectHead, fillSlot],
      },
    });

    const home = await readFile(path.join(result.outDir, 'index.html'), 'utf8');
    expect(home).toContain('data-generator="test"'); // html:attrs merge
    expect(home).toContain('<meta name="x-test" content="injected">'); // html:head collect
    expect(home).toContain('Feedback'); // slot:fill
    expect(home).toContain('--pd-test:1'); // theme css composed
    // frontmatter nav ordering: Alpha (1) before Bravo (9).
    const nav = /<nav>([^<]*)<\/nav>/.exec(home)?.[1] ?? '';
    expect(nav.indexOf('Alpha')).toBeLessThan(nav.indexOf('Bravo'));
  });
});

describe('build — asset externalization + CSP (ADR-0012)', () => {
  it('writes assets/perfdocs.css, links it, and emits the CSP meta', async () => {
    const result = await build({
      root,
      theme,
      inline: {
        site: { title: 'Fixture', base: '/' },
        build: { inlineAssets: false, csp: "default-src 'self'; style-src 'self'" },
      },
    });

    // Stylesheet is a real file, and the page links it rather than inlining.
    expect(existsSync(path.join(result.outDir, 'assets', 'perfdocs.css'))).toBe(true);
    const home = await readFile(path.join(result.outDir, 'index.html'), 'utf8');
    expect(home).toContain('<link rel="stylesheet" href="/assets/perfdocs.css">');
    expect(home).not.toContain('--pd-test:1'); // css no longer inlined
    expect(home).toContain('Content-Security-Policy');
  });

  it('keeps default behavior inline when inlineAssets is not set', async () => {
    const result = await build({ root, theme, inline: { site: { title: 'Fixture' } } });
    const home = await readFile(path.join(result.outDir, 'index.html'), 'utf8');
    expect(home).toContain('--pd-test:1'); // css inlined by default
    expect(home).not.toContain('<link rel="stylesheet"'); // and not linked
  });
});

describe('build — strict CSP: inline <style>/<script> extracted (Stage 5.4)', () => {
  const inlinePlugin: Plugin = {
    name: 'injects-inline',
    setup({ hooks }) {
      hooks.on('html:head', () => '<style>.x{color:red}</style><script>window.__x=1</script>');
    },
  };

  it('moves every inline style/script to hashed files and links them', async () => {
    const result = await build({
      root,
      theme,
      inline: {
        site: { title: 'Fixture', base: '/' },
        build: {
          inlineAssets: false,
          csp: "default-src 'self'; style-src 'self'; script-src 'self'",
        },
        plugins: [inlinePlugin],
      },
    });
    const home = await readFile(path.join(result.outDir, 'index.html'), 'utf8');

    // No inline style/script bodies remain in the document.
    expect(home).not.toContain('<style>');
    expect(home).not.toContain('window.__x=1');
    expect(home).toContain('<link rel="stylesheet"'); // linked instead of inlined

    // The extracted files physically exist with the original bodies.
    const assetsDir = path.join(result.outDir, 'assets');
    const assets = await readdir(assetsDir);
    const cssFiles = assets.filter((a) => a.endsWith('.css'));
    const jsFiles = assets.filter((a) => a.endsWith('.js'));
    expect(jsFiles.length).toBeGreaterThan(0);
    const jsBody = await readFile(path.join(assetsDir, jsFiles[0]!), 'utf8');
    expect(jsBody).toBe('window.__x=1');
    // css dir holds the main perfdocs.css plus the extracted plugin style.
    expect(cssFiles.some((f) => f === 'perfdocs.css')).toBe(true);
  });
});

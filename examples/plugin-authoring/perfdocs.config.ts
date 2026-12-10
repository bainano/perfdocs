import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { defineConfig, type Plugin } from '@perfdocs/core';
import { mdx } from '@perfdocs/plugin-mdx';

/**
 * This example is a *living reference* for plugin authors. Each plugin below demonstrates a
 * different hook + a different composition mode, with no changes to the core. They also serve
 * as regression fixtures: `perfdocs build` must emit their effects into the HTML/files.
 */

// 1) waterfall `html:transform` — prepend a reading-time badge computed from the page body.
function readingTime(): Plugin {
  return {
    name: 'demo:reading-time',
    setup({ hooks }) {
      hooks.on('html:transform', ({ page }) => {
        const words = page.raw
          .replace(/<[^>]+>/g, '')
          .split(/\s+/)
          .filter(Boolean).length;
        const mins = Math.max(1, Math.round(words / 200));
        return `<div class="pd-meta" data-words="${words}">☕ ${mins} min read</div>\n${page.html}`;
      });
    },
  };
}

// 2) waterfall `html:transform` — append an "Edit on GitHub" link, using the `user` config bag.
function editLink(): Plugin {
  return {
    name: 'demo:edit-link',
    setup({ hooks, config }) {
      const base = String((config.user?.editBase as string | undefined) ?? '');
      if (!base) return;
      hooks.on('html:transform', ({ page }) => {
        const href = `${base.replace(/\/$/, '')}/${page.srcPath}`;
        return `${page.html}\n<p class="pd-edit"><a href="${href}">✎ Edit this page</a></p>`;
      });
    },
  };
}

// 3) collect `html:head` + merge `html:attrs` — inject a per-page description + a marker attr.
function metaTags(): Plugin {
  return {
    name: 'demo:meta',
    setup({ hooks }) {
      hooks.on('html:head', ({ page }) => `<meta name="perfdocs:route" content="${page.route}">`);
      hooks.on('html:attrs', () => ({ 'data-theme-hooks': 'on' }));
    },
  };
}

// 4) `build:end` — emit a sitemap.xml after all pages are rendered (file side-effect).
function sitemap(): Plugin {
  return {
    name: 'demo:sitemap',
    setup({ hooks }) {
      hooks.on('build:end', async ({ config, outDir, pages }) => {
        const origin = (config.site.url ?? 'https://example.com').replace(/\/$/, '');
        const urls = pages
          .map((p) => `  <url><loc>${origin}${p.route === '/' ? '' : p.route}</loc></url>`)
          .join('\n');
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
        await writeFile(path.join(outDir, 'sitemap.xml'), xml, 'utf8');
      });
    },
  };
}

// 5) `slot:fill` — inject markup into named theme regions without editing the theme.
function widgets(): Plugin {
  return {
    name: 'demo:widgets',
    setup({ hooks }) {
      hooks.on('slot:fill', ({ slot, page }) => {
        if (slot === 'header:start') return '<a class="pd-skip" href="#main">Skip to content</a>';
        if (slot === 'content:end')
          return `<div class="pd-helpful">Was this page helpful? <em>${page.title}</em></div>`;
        return; // void → contribute nothing to this slot
      });
    },
  };
}

export default defineConfig({
  site: {
    title: 'Authoring Plugins',
    url: 'https://perfdocs.example',
    description: 'Every hook, exercised.',
  },
  theme: { layout: 'wide', css: ['./theme.css'] },
  user: {
    editBase: 'https://github.com/bainano/perfdocs/edit/main/examples/plugin-authoring',
  },
  plugins: [mdx(), readingTime(), editLink(), metaTags(), sitemap(), widgets()],
});

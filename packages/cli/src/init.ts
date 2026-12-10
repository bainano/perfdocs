/**
 * `perfdocs init` — scaffold a ready-to-run documentation project in seconds.
 *
 * Scaffolding is the single biggest authoring-DX lever: it turns "clone an example and delete
 * things" into one command, and the generated files double as living documentation of the config
 * surface. Non-destructive by design — it refuses to clobber an existing config unless --force.
 */
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';

export interface InitOptions {
  force?: boolean;
  title?: string;
}

const CONFIG_TEMPLATE = (title: string): string => `import { defineConfig } from '@perfdocs/core';

// Docs: https://github.com/bainano/perfdocs  ·  $schema for editor autocomplete:
// (run \`perfdocs schema\` to emit perfdocs.schema.json next to this file)
export default defineConfig({
  site: {
    title: ${JSON.stringify(title)},
    description: 'Documentation for ${title}.',
    // url: 'https://your-site.example',   // set to enable canonical URLs, OG tags & sitemap
    // base: '/',                           // sub-path if served under /docs/ etc.
    navFrom: 'frontmatter',               // order pages by their \`order\` frontmatter
  },
  theme: {
    layout: 'docs',                       // 'docs' | 'single' | 'wide'
    tokens: {
      // '--pd-brand': '#6d5efc',          // override any design token, no theme edit needed
    },
  },
  plugins: [
    // import { mdx } from '@perfdocs/plugin-mdx';
    // import { search } from '@perfdocs/plugin-search';
    // mdx(), search(),
  ],
});
`;

const INDEX_TEMPLATE = (title: string): string => `---
title: Home
description: Welcome to ${title}.
---

# ${title}

Edit \`docs/index.md\` to get started. Pages are Markdown with optional \`---\` frontmatter:

- \`title\`, \`description\`, \`order\`, \`draft\`, \`layout\`, \`tags\`, \`image\`

Try \`perfdocs dev\` for live reload, and \`perfdocs build\` to emit the static site.
`;

const GITIGNORE = `# PerfDocs output + local cache\ndist/\n.perfdocs/\n*.log\n`;

async function exists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export interface InitResult {
  created: string[];
  skipped: string[];
}

export async function runInit(target: string, opts: InitOptions = {}): Promise<InitResult> {
  const root = path.resolve(target);
  const title = (opts.title ?? path.basename(root)) || 'My Docs';
  const created: string[] = [];
  const skipped: string[] = [];

  const configPath = path.join(root, 'perfdocs.config.ts');
  if ((await exists(configPath)) && !opts.force) {
    throw new Error(`perfdocs.config.ts already exists in ${root} (use --force to overwrite)`);
  }

  const write = async (rel: string, content: string): Promise<void> => {
    const abs = path.join(root, rel);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, content, 'utf8');
    created.push(rel);
  };

  await write('perfdocs.config.ts', CONFIG_TEMPLATE(title));
  await write('docs/index.md', INDEX_TEMPLATE(title));
  if (!(await exists(path.join(root, '.gitignore')))) {
    await write('.gitignore', GITIGNORE);
  } else {
    skipped.push('.gitignore');
  }

  return { created, skipped };
}

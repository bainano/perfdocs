import { describe, it, expect } from 'vitest';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runInit } from '../src/init.ts';

describe('cli init — scaffold', () => {
  it('creates a config, a starter page and a gitignore', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'perfdocs-init-'));
    const res = await runInit(dir, { title: 'Acme' });

    expect(res.created).toContain('perfdocs.config.ts');
    expect(res.created).toContain('docs/index.md');
    expect(res.created).toContain('.gitignore');

    const config = await readFile(path.join(dir, 'perfdocs.config.ts'), 'utf8');
    expect(config).toContain('defineConfig');
    expect(config).toContain('"Acme"');

    const page = await readFile(path.join(dir, 'docs', 'index.md'), 'utf8');
    expect(page).toContain('# Acme');
  });

  it('refuses to clobber an existing config unless forced', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'perfdocs-init-'));
    await runInit(dir, { title: 'One' });
    await expect(runInit(dir)).rejects.toThrow(/already exists/);
    // --force succeeds
    const res = await runInit(dir, { force: true, title: 'Two' });
    expect(res.created).toContain('perfdocs.config.ts');
  });
});

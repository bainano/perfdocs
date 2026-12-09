// Repo cleanup: remove generated build artifacts only. Never touches source content.
import { readdirSync, rmSync, existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const GEN_DIRS = ['dist', 'build', '.perfdocs'];

function dirsIn(base) {
  const abs = path.join(root, base);
  if (!existsSync(abs)) return [];
  return readdirSync(abs, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => path.join(abs, e.name));
}

const candidates = [...dirsIn('packages'), ...dirsIn('examples')];
for (const pkg of candidates) {
  for (const gen of GEN_DIRS) {
    const p = path.join(pkg, gen);
    if (existsSync(p)) {
      rmSync(p, { recursive: true, force: true });
      console.log('removed', path.relative(root, p));
    }
  }
}
console.log('clean done');

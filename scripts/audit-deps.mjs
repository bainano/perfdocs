// Dependency-direction audit (enforces ADR-0003). Exits non-zero on any illegal edge.
// Rules:
//   - @perfdocs/types imports NO other @perfdocs/* package (and no runtime deps at all).
//   - @perfdocs/core may import @perfdocs/types only — never any theme/plugin/cli.
//   - theme-* / plugin-* may import core and/or types — never cli or another plugin/theme.
//   - cli may import core + themes (never create/*).
//   - examples may import anything.
// It scans BOTH package.json workspace deps AND `from '@perfdocs/…'` import statements.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const groups = {
  types: ['types'],
  core: ['core'],
  theme: readdirSafe('packages').filter((p) => p.startsWith('theme-')),
  plugin: readdirSafe('packages').filter((p) => p.startsWith('plugin-')),
  cli: ['cli'],
};
const layer = { types: 0, core: 1, theme: 2, plugin: 2, cli: 3 };
const nameOf = (dir) =>
  `@perfdocs/${dir.replace('theme-', 'theme-').replace('plugin-', 'plugin-')}`;

const errors = [];

for (const pkgDir of readdirSafe('packages')) {
  const pkgName = JSON.parse(
    readFileSync(path.join(root, 'packages', pkgDir, 'package.json'), 'utf8'),
  ).name;
  const group = groupOf(pkgDir);
  const declared = depsOf(path.join(root, 'packages', pkgDir, 'package.json'));
  const imported = importsOf(path.join(root, 'packages', pkgDir, 'src'));

  const edges = new Set([...declared, ...imported].filter((d) => d.startsWith('@perfdocs/')));
  for (const dep of edges) {
    const depDir = dep.replace('@perfdocs/', '');
    const depGroup = groupOf(depDir);
    const depLayer = layer[depGroup] ?? 99;
    const selfLayer = layer[group] ?? 99;

    // types must not import anything; core must not import theme/plugin/cli; etc.
    if (group === 'types')
      errors.push(`${pkgName}: types package must import no @perfdocs/* (found ${dep})`);
    else if (
      group === 'core' &&
      (depGroup === 'theme' || depGroup === 'plugin' || depGroup === 'cli')
    )
      errors.push(`${pkgName}: core may not depend on ${depGroup} (${dep})`);
    else if ((group === 'theme' || group === 'plugin') && depGroup === 'cli')
      errors.push(`${pkgName}: ${group} may not depend on cli (${dep})`);
    else if ((group === 'theme' || group === 'plugin') && depGroup === group && depDir !== pkgDir)
      errors.push(`${pkgName}: ${group} should not depend on sibling ${group} (${dep})`);
    else if (depLayer > selfLayer)
      errors.push(`${pkgName}: upward dependency ${dep} (layer ${depLayer} > ${selfLayer})`);
  }
}

if (errors.length) {
  console.error('✗ dependency audit failed:');
  for (const e of errors) console.error('  •', e);
  process.exit(1);
}
console.log(`✓ dependency direction OK across ${readdirSafe('packages').length} packages`);

function groupOf(dir) {
  if (groups.types.includes(dir)) return 'types';
  if (groups.core.includes(dir)) return 'core';
  if (groups.theme.includes(dir)) return 'theme';
  if (groups.plugin.includes(dir)) return 'plugin';
  if (groups.cli.includes(dir)) return 'cli';
  return 'other';
}

function depsOf(pkgJsonPath) {
  const j = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
  return Object.keys({ ...(j.dependencies || {}), ...(j.peerDependencies || {}) });
}

function importsOf(dir) {
  const out = new Set();
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    const abs = path.join(dir, f);
    if (statSync(abs).isDirectory()) {
      for (const d of importsOf(abs)) out.add(d);
    } else if (/\.tsx?$/.test(f)) {
      const src = readFileSync(abs, 'utf8');
      const re = /from\s+['"](@perfdocs\/[^'"]+)['"]/g;
      let m;
      while ((m = re.exec(src))) out.add(m[1]);
    }
  }
  return out;
}

function readdirSafe(dir) {
  const abs = path.join(root, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs).filter((n) => existsSync(path.join(abs, n, 'package.json')));
}
// nameOf kept for potential future use without breaking strict lint
void nameOf;

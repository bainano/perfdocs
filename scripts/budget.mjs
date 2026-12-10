// PerfDocs budget gate (ADR-0006): cheap, deterministic a11y + size checks on BUILT output.
// Run AFTER a build, against one or more dist directories:
//   node scripts/budget.mjs [distDir ...]        (default: docs-site + examples/*/dist)
// Fails (exit 1) with a precise report if a page breaks an accessibility/size budget. It is a
// guardrail, not a substitute for axe — Stage 6+ can swap the a11y checks for @axe-core/playwright.
import { readdir, stat, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const MAX_HTML_BYTES = 90 * 1024; // per page (uncompressed) — docs pages should be tiny.
const MAX_TOTAL_MB = 6; // per dist tree.

const args = process.argv.slice(2);
const defaults = ['docs-site/dist', 'examples/first-party/dist', 'examples/basic/dist'];
const dirs = (args.length ? args : defaults).map((d) => path.resolve(d));

/** Recursively collect files matching an extension. */
async function walk(dir, out = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) await walk(abs, out);
    else out.push(abs);
  }
  return out;
}

const failures = [];
let checkedPages = 0;

for (const dir of dirs) {
  if (!existsSync(dir)) {
    failures.push(`missing dist dir (did you build?): ${dir}`);
    continue;
  }
  const files = await walk(dir);
  let total = 0;
  for (const f of files) total += (await stat(f)).size;

  if (total / 1024 / 1024 > MAX_TOTAL_MB) {
    failures.push(`${dir}: total ${(total / 1024 / 1024).toFixed(2)}MB exceeds ${MAX_TOTAL_MB}MB`);
  }

  for (const f of files.filter((x) => x.endsWith('.html'))) {
    checkedPages++;
    const html = await readFile(f, 'utf8');
    const rel = path.relative(dir, f);
    const size = (await stat(f)).size;
    if (size > MAX_HTML_BYTES)
      failures.push(`${rel}: ${Math.round(size / 1024)}KB > ${MAX_HTML_BYTES / 1024}KB`);

    // a11y basics (pragmatic static checks)
    const htmlTag = /<html\b[^>]*>/i.exec(html)?.[0] ?? '';
    if (!/\blang\s*=/i.test(htmlTag)) failures.push(`${rel}: <html> missing lang attribute`);
    if (!/<meta\b[^>]*name=["']viewport["']/i.test(html))
      failures.push(`${rel}: missing viewport meta`);
    const h1s = (html.match(/<h1\b/gi) || []).length;
    if (h1s !== 1) failures.push(`${rel}: expected exactly one <h1>, found ${h1s}`);
    for (const img of html.match(/<img\b[^>]*>/gi) || []) {
      if (!/\balt\s*=/i.test(img)) failures.push(`${rel}: <img> without alt: ${img.slice(0, 60)}`);
    }
    // No inline event handlers (they require unsafe-hashes CSP; keep markup clean).
    if (/\son[a-z]+\s*=\s*["'][^"']*["']/i.test(html))
      failures.push(`${rel}: inline on* event handler found`);
  }
  console.log(
    `  ✓ ${path.relative(process.cwd(), dir)}: ${files.filter((x) => x.endsWith('.html')).length} pages, ${(total / 1024).toFixed(0)}KB`,
  );
}

console.log('');
if (failures.length) {
  console.error(`✗ budget gate failed (${failures.length} issue(s)):`);
  for (const f of failures) console.error('  • ' + f);
  process.exit(1);
}
console.log(`✓ budgets OK — ${checkedPages} pages within a11y + size limits`);

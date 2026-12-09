#!/usr/bin/env node
// PerfDocs CLI. Runs directly under Node 22.6+/24 (TypeScript type stripping), which is
// what makes "zero build to get started" true for local development. Stage 3 publishes a
// compiled bin for npm installs; the command surface below is the stable contract.
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { watch } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { build } from '@perfdocs/core';
import theme from '@perfdocs/theme-default';

const argv = process.argv.slice(2);
const cmd = argv[0] ?? 'help';
const opts = parseFlags(argv.slice(1));

const root = path.resolve(opts.root ?? process.cwd());

main().catch((err) => {
  console.error('\n\u2717 perfdocs error:', err instanceof Error ? err.message : err);
  process.exit(1);
});

async function main() {
  switch (cmd) {
    case 'build':
      await runBuild(true);
      break;
    case 'dev':
    case 'start': {
      await runBuild(false);
      const port = Number(opts.port ?? 4173);
      const outDir = await getOutDir();
      startServer(outDir, port, true);
      startWatch(async () => {
        await runBuild(false);
        console.log('  ↻ rebuilt');
      });
      console.log(
        `\n  perfdocs dev  →  http://localhost:${port}\n  watching ${root} … (Ctrl+C to stop)\n`,
      );
      break;
    }
    case 'preview': {
      const outDir = await getOutDir();
      const port = Number(opts.port ?? 4173);
      if (!existsSync(outDir)) {
        throw new Error(`Nothing to preview. Run \`perfdocs build\` first (expected ${outDir}).`);
      }
      startServer(outDir, port, false);
      console.log(`\n  perfdocs preview  →  http://localhost:${port}\n`);
      break;
    }
    case 'version':
    case '-v':
    case '--version':
      console.log('perfdocs 0.0.0 (stage-1)');
      break;
    case 'help':
    default:
      printHelp();
  }
}

async function runBuild(verbose: boolean) {
  const started = Date.now();
  const res = await build({ root, config: opts.config, theme, verbose });
  if (verbose) {
    console.log(
      `\n  ✓ built ${res.pages.length} page(s) → ${path.relative(root, res.outDir) || '.'} in ${Date.now() - started}ms\n`,
    );
  }
  return res;
}

async function getOutDir(): Promise<string> {
  // Cheap re-read of the config to know where to serve, without a full build.
  const { resolveConfig } = await import('@perfdocs/core');
  const cfg = await resolveConfig(root, opts.config);
  return path.resolve(root, cfg.build.outDir);
}

function startServer(dir: string, port: number, spaFallback: boolean) {
  const server = createServer((req, res) => {
    const url = decodeURIComponent((req.url ?? '/').split('?')[0]!);
    const target = path.join(dir, path.normalize(url));

    const tryFiles = [target, `${target}.html`, path.join(target, 'index.html')];
    const hit = tryFiles.find((f) => existsSync(f) && isFile(f));

    if (hit) {
      res.writeHead(200, { 'content-type': contentType(hit), 'cache-control': 'no-cache' });
      createReadStream(hit).pipe(res);
      return;
    }
    if (spaFallback) {
      const idx = path.join(dir, 'index.html');
      if (existsSync(idx)) {
        res.writeHead(200, {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-cache',
        });
        createReadStream(idx).pipe(res);
        return;
      }
    }
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
  });
  server.on('error', (e: NodeJS.ErrnoException) => {
    if (e.code === 'EADDRINUSE') {
      console.error(`\n  ✗ port ${port} is busy — pass --port <n>\n`);
      process.exit(1);
    }
    throw e;
  });
  server.listen(port);
}

function startWatch(cb: () => Promise<void>) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const srcDir = path.join(root, 'docs');
  const dir = existsSync(srcDir) ? srcDir : root;
  try {
    watch(dir, { recursive: true }, (_e, file) => {
      if (file && /[\\/](dist|node_modules)[\\/]/.test(String(file))) return;
      if (String(file).endsWith('.md')) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void cb(), 60);
      }
    });
  } catch {
    console.warn('  (live reload unavailable on this platform; run `perfdocs build` manually)');
  }
}

function parseFlags(args: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = args[i + 1];
      if (next && !next.startsWith('--')) {
        out[key] = next;
        i++;
      } else {
        out[key] = 'true';
      }
    } else if (a === '-p') {
      out.port = args[++i]!;
    }
  }
  return out;
}

function isFile(f: string): boolean {
  try {
    return statSync(f).isFile();
  } catch {
    return false;
  }
}

function contentType(f: string): string {
  const ext = path.extname(f).toLowerCase();
  const map: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
  };
  return map[ext] ?? 'application/octet-stream';
}

function printHelp() {
  console.log(`
PerfDocs — lightweight, customizable, extensible docs

Usage: perfdocs <command> [options]

Commands
  build              Build the static site to outDir
  dev | start        Build once, then serve + live-reload on edits
  preview            Serve an already-built outDir
  version            Print the version
  help               Show this message

Options
  --root <dir>       Project root (default: cwd)
  --config <file>    Path to perfdocs.config.* (default: auto-discover)
  --port <n>         Port for dev/preview (default: 4173)
`);
}

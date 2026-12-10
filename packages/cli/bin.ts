#!/usr/bin/env node
// PerfDocs CLI. Runs directly under Node 22.6+/24 (TypeScript type stripping), which is
// what makes "zero build to get started" true for local development. Stage 3 publishes a
// compiled bin for npm installs; the command surface below is the stable contract.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import type { Socket } from 'node:net';
import { createReadStream, existsSync, statSync, readFileSync } from 'node:fs';
import { watch } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { build } from '@perfdocs/core';
import { configSchemaJson } from '@perfdocs/core';
import type { Plugin } from '@perfdocs/core';
import theme from '@perfdocs/theme-default';
import { runInit } from './src/init.ts';

const VERSION = readPkgVersion();

const argv = process.argv.slice(2);
const cmd = argv[0] ?? 'help';
const opts = parseFlags(argv.slice(1));

const root = path.resolve(opts.root ?? process.cwd());

async function main() {
  switch (cmd) {
    case 'build':
      await runBuild(true);
      break;
    case 'dev':
    case 'start': {
      const port = Number(opts.port ?? 4173);
      await runBuild(false, true);
      const outDir = await getOutDir();
      const { broadcast } = startServer(outDir, port, true);
      startWatch(async () => {
        try {
          await runBuild(false, true);
          broadcast('reload');
          console.log('  ↻ rebuilt');
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          broadcast(JSON.stringify({ type: 'error', message }));
          console.error('  ✗ build failed:', message);
        }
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
      console.log(`perfdocs ${VERSION}`);
      break;
    case 'init': {
      const target = positional(argv.slice(1))[0] ?? opts.dir ?? process.cwd();
      const res = await runInit(target, { force: opts.force === 'true', title: opts.title });
      console.log(`\n  ✓ scaffolded a PerfDocs site in ${path.resolve(target)}`);
      for (const f of res.created) console.log(`    + ${f}`);
      for (const f of res.skipped) console.log(`    · kept existing ${f}`);
      console.log(
        `\n  Next:\n    cd ${path.relative(process.cwd(), path.resolve(target)) || '.'}\n    pnpm add -D @perfdocs/cli @perfdocs/core   (or npm i -D)\n    pnpm perfdocs dev\n`,
      );
      break;
    }
    case 'add': {
      const name = positional(argv.slice(1))[0];
      printAddGuide(name);
      break;
    }
    case 'schema': {
      const json = configSchemaJson();
      if (opts.stdout === 'true') {
        console.log(json);
        break;
      }
      const out = opts.out ?? path.join(root, 'perfdocs.schema.json');
      const { writeFile: wf } = await import('node:fs/promises');
      await wf(out, json, 'utf8');
      console.log(
        `\n  ✓ wrote ${path.relative(process.cwd(), out) || out}\n  Add  "$schema": "./perfdocs.schema.json"  to a JSON config, or open it in your editor.\n`,
      );
      break;
    }
    case 'help':
    default:
      printHelp();
  }
}

async function runBuild(verbose: boolean, dev = false) {
  const started = Date.now();
  const res = await build({
    root,
    config: opts.config,
    theme,
    verbose,
    additionalPlugins: dev ? [devLiveReload()] : undefined,
  });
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
  const clients = new Set<Socket>();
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

  // Minimal RFC 6455 upgrade for the live-reload channel (no external `ws` dependency).
  server.on('upgrade', (req, socket: Socket) => {
    const isWs = (req.url ?? '').split('?')[0] === '/__perfdocs-ws';
    const key = req.headers['sec-websocket-key'];
    if (!isWs || typeof key !== 'string') {
      socket.destroy();
      return;
    }
    const accept = createHash('sha1')
      .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    clients.add(socket);
    socket.on('close', () => clients.delete(socket));
    socket.on('error', () => clients.delete(socket));
    // Drain client frames so the socket doesn't buffer; we don't need client→server messages.
    socket.on('data', () => {});
  });

  const broadcast = (text: string) => {
    const frame = encodeFrame(text);
    for (const s of clients) {
      try {
        s.write(frame);
      } catch {
        clients.delete(s);
      }
    }
  };

  server.on('error', (e: NodeJS.ErrnoException) => {
    if (e.code === 'EADDRINUSE') {
      console.error(`\n  ✗ port ${port} is busy — pass --port <n>\n`);
      process.exit(1);
    }
    throw e;
  });
  server.listen(port);
  return { broadcast };
}

/** Encode an unfragmented, unmasked server→client text frame. */
function encodeFrame(str: string): Buffer {
  const payload = Buffer.from(str, 'utf8');
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.from([0x81, len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

/**
 * Dev-mode plugin (injected by the CLI, never part of user config): adds the live-reload client
 * and a build-error overlay. Uses `location.host` so the WS endpoint needs no port wiring.
 */
function devLiveReload(): Plugin {
  return {
    name: 'perfdocs:dev',
    setup({ hooks }) {
      hooks.on('html:head', () => `<script>${DEV_CLIENT}</script>`);
    },
  };
}

const DEV_CLIENT = `
(function(){
  var url = (location.protocol==='https:'?'wss://':'ws://') + location.host + '/__perfdocs-ws';
  var overlay = null;
  function showError(msg){
    if(!overlay){
      overlay=document.createElement('div');
      overlay.id='pd-dev-error';
      overlay.setAttribute('style','position:fixed;left:0;right:0;bottom:0;max-height:45vh;overflow:auto;background:#2a1215;color:#ffd7d7;font:13px/1.5 monospace;padding:14px 18px;border-top:3px solid #e0455a;z-index:99999;white-space:pre-wrap');
      document.body.appendChild(overlay);
    }
    overlay.textContent = 'PerfDocs build error\\n\\n' + msg;
  }
  function connect(){
    var ws; try{ ws=new WebSocket(url); }catch(e){ return; }
    ws.onmessage=function(ev){
      if(ev.data==='reload'){ location.reload(); return; }
      try{ var d=JSON.parse(ev.data); if(d.type==='error') showError(d.message); }catch(_){}
    };
    ws.onclose=function(){ setTimeout(connect, 800); };
    ws.onerror=function(){ try{ws.close();}catch(_){}};
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',connect); else connect();
})();
`;

function startWatch(cb: () => Promise<void>) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const RELEVANT = /\.(md|mdx|css|json|ya?ml|ts|tsx|js)$/i;
  try {
    watch(root, { recursive: true }, (_e, file) => {
      const f = String(file ?? '');
      if (/[\\/](dist|build|node_modules|\.perfdocs|\.git)[\\/]/.test(f) || f.endsWith('.log'))
        return;
      if (RELEVANT.test(f)) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => void cb(), 60);
      }
    });
  } catch {
    console.warn('  (live reload unavailable on this platform; run `perfdocs build` manually)');
  }
}

/** Non-flag positional arguments (ignoring --flags and their values). */
function positional(args: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a.startsWith('-')) {
      const next = args[i + 1];
      if (next && !next.startsWith('-')) i++; // skip a flag's value
      continue;
    }
    out.push(a);
  }
  return out;
}

const KNOWN_PLUGINS: Record<string, { pkg: string; factory: string; desc: string }> = {
  mdx: {
    pkg: '@perfdocs/plugin-mdx',
    factory: 'mdx',
    desc: 'remark/rehype content pipeline (GFM, ::: containers).',
  },
  seo: {
    pkg: '@perfdocs/plugin-seo',
    factory: 'seo',
    desc: 'canonical/OG/Twitter + sitemap.xml + robots.txt.',
  },
  rss: {
    pkg: '@perfdocs/plugin-rss',
    factory: 'rss',
    desc: 'RSS 2.0 feed from dated content collections.',
  },
  search: {
    pkg: '@perfdocs/plugin-search',
    factory: 'search',
    desc: 'dependency-free local full-text search.',
  },
  tabs: {
    pkg: '@perfdocs/plugin-tabs',
    factory: 'tabs',
    desc: ':::tabs / :::tab interactive tab groups.',
  },
  analytics: {
    pkg: '@perfdocs/plugin-analytics',
    factory: 'analytics',
    desc: 'non-blocking analytics snippet.',
  },
};

/** Non-destructive: prints the exact wiring for a plugin so authors paste it in. */
function printAddGuide(name?: string): void {
  if (!name || !(name in KNOWN_PLUGINS)) {
    console.log(
      `\n  perfdocs add <plugin>\n\n  Known plugins:\n${Object.entries(KNOWN_PLUGINS)
        .map(([k, v]) => `    ${k.padEnd(10)} ${v.desc}`)
        .join('\n')}\n`,
    );
    if (name) console.error(`  ✗ unknown plugin "${name}"\n`);
    return;
  }
  const p = KNOWN_PLUGINS[name]!;
  console.log(`\n  1) install\n      pnpm add -D ${p.pkg}\n`);
  console.log(
    `  2) import in perfdocs.config.ts\n      import { ${p.factory} } from '${p.pkg}';\n`,
  );
  console.log(`  3) add to the plugins array\n      plugins: [ ${p.factory}() ]\n`);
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

/** Read the package version from the nearest package.json (works in dev `bin.ts` and built `dist/bin.js`). */
function readPkgVersion(): string {
  for (const rel of ['../package.json', './package.json']) {
    try {
      return JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8')).version ?? '0.0.0';
    } catch {
      /* try next candidate */
    }
  }
  return '0.0.0';
}

function printHelp() {
  console.log(`
PerfDocs ${VERSION} — lightweight, customizable, extensible docs

Usage: perfdocs <command> [options]

Commands
  init [dir]         Scaffold a new docs project (config + docs/ + .gitignore)
  build              Build the static site to outDir
  dev | start        Build once, then serve + live-reload on edits
  preview            Serve an already-built outDir
  add <plugin>       Show how to wire a first-party plugin into your config
  schema             Write perfdocs.schema.json (editor autocomplete / JSON validation)
  version            Print the version
  help               Show this message

Options
  --root <dir>       Project root for build/dev/preview (default: cwd)
  --config <file>    Path to perfdocs.config.* (default: auto-discover)
  --port, -p <n>     Port for dev/preview (default: 4173)
  --title <t>        Site title for \`init\` (default: folder name)
  --force            \`init\`: overwrite an existing config
  --out <file>       \`schema\`: output path (default: <root>/perfdocs.schema.json)
  --stdout           \`schema\`: print to stdout instead of a file
`);
}

// Invoked last so every module-level const (e.g. KNOWN_PLUGINS) is initialized before main runs.
main().catch((err) => {
  console.error('\n\u2717 perfdocs error:', err instanceof Error ? err.message : err);
  process.exit(1);
});

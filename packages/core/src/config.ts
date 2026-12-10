import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { DEFAULT_CONFIG, type PerfDocsConfig, type ResolvedConfig } from './types.ts';
import { assertValidConfig } from './schema.ts';

const CONFIG_CANDIDATES = [
  'perfdocs.config.ts',
  'perfdocs.config.js',
  'perfdocs.config.mjs',
  'perfdocs.config.json',
];

/**
 * Resolve a user config file into a fully-defaulted ResolvedConfig.
 *
 * Node 22.6+/24 runs `.ts` directly (type stripping), so for local development the
 * engine loads the config with a plain dynamic `import()`. In production the CLI may
 * pre-bundle; either way this function is the single normalization point so the engine
 * only ever sees a complete, validated object.
 */
export async function resolveConfig(root: string, explicitPath?: string): Promise<ResolvedConfig> {
  let configPath: string;
  let userConfig: PerfDocsConfig;

  if (explicitPath) {
    configPath = path.isAbsolute(explicitPath) ? explicitPath : path.resolve(root, explicitPath);
    userConfig = await importConfigFile(configPath);
  } else {
    const found = CONFIG_CANDIDATES.map((c) => path.resolve(root, c)).find((c) => existsSync(c));
    if (!found) {
      throw new Error(
        `No config found. Expected one of: ${CONFIG_CANDIDATES.join(', ')} (searched in ${root})`,
      );
    }
    configPath = found;
    userConfig = await importConfigFile(found);
  }

  // Runtime gate: precise, path-annotated errors for declarative config mistakes (ADR-0008).
  assertValidConfig(userConfig, configPath);

  return mergeConfig(root, configPath, userConfig);
}

export function mergeConfig(
  root: string,
  configPath: string,
  user: PerfDocsConfig,
): ResolvedConfig {
  const d = DEFAULT_CONFIG;
  return {
    site: {
      ...d.site,
      ...user.site,
      title: user.site?.title ?? d.site.title,
      base: normalizeBase(user.site?.base ?? d.site.base),
      navFrom: user.site?.navFrom ?? d.site.navFrom,
    },
    theme: {
      layout: user.theme?.layout ?? d.theme.layout,
      tokens: { ...user.theme?.tokens },
      schemes: { light: { ...user.theme?.schemes?.light }, dark: { ...user.theme?.schemes?.dark } },
      css: user.theme?.css ?? [],
    },
    markdown: {
      gfm: user.markdown?.gfm ?? d.markdown.gfm,
      headingAnchors: user.markdown?.headingAnchors ?? d.markdown.headingAnchors,
      options: user.markdown?.options,
    },
    build: {
      srcDir: user.build?.srcDir ?? d.build.srcDir,
      outDir: user.build?.outDir ?? d.build.outDir,
      extensions: user.build?.extensions ?? [...d.build.extensions],
      prettyUrls: user.build?.prettyUrls ?? d.build.prettyUrls,
      inlineAssets: user.build?.inlineAssets ?? true,
      csp: user.build?.csp,
    },
    i18n: user.i18n,
    plugins: user.plugins ?? [],
    themeModule: user.themeModule,
    user: user.user ?? {},
    configPath,
  };
}

async function importConfigFile(absPath: string): Promise<PerfDocsConfig> {
  if (!existsSync(absPath)) {
    throw new Error(`Config file does not exist: ${absPath}`);
  }
  if (absPath.endsWith('.json')) {
    const mod = await import(pathToFileURL(absPath).href, { with: { type: 'json' } });
    return (mod.default ?? mod) as PerfDocsConfig;
  }
  const mod = await import(pathToFileURL(absPath).href);
  return (mod.default ?? mod) as PerfDocsConfig;
}

export function normalizeBase(base: string): string {
  if (!base || base === '/') return '/';
  let b = base.startsWith('/') ? base : `/${base}`;
  if (!b.endsWith('/')) b += '/';
  return b;
}

/**
 * Identity helper for typed, autocompleted config files:
 *   export default defineConfig({ ... })
 * It exists purely for DX (editor IntelliSense + type checking) and is a no-op at runtime.
 */
export function defineConfig(config: PerfDocsConfig): PerfDocsConfig {
  return config;
}

export { pathToFileURL, fileURLToPath };

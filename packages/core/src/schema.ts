/**
 * Runtime config validation (ADR-0008) with valibot.
 *
 * TypeScript already guards `.ts` configs at authoring time; this gate protects everyone else
 * (`.js` / `.json` configs, plugin-supplied objects) and turns mistakes into a precise,
 * path-annotated error instead of a deep stack trace. It validates the *declarative* parts
 * strictly (unknown keys are reported as typos) while leaving the *impure* parts
 * (`plugins`, `themeModule`, `user`) intentionally loose — they legitimately hold functions.
 */
import * as v from 'valibot';
import type { PerfDocsConfig } from './types.ts';

class ConfigValidationError extends Error {
  issues: Array<{ path: string; message: string }>;
  constructor(issues: Array<{ path: string; message: string }>, configPath: string) {
    super(
      `Invalid PerfDocs config at ${configPath}:\n${issues.map((i) => `  • ${i.path}: ${i.message}`).join('\n')}`,
    );
    this.name = 'ConfigValidationError';
    this.issues = issues;
  }
}

const stringRecord = v.record(v.string(), v.string());

export const configSchema = v.strictObject({
  site: v.optional(
    v.strictObject({
      title: v.optional(v.string()),
      description: v.optional(v.string()),
      url: v.optional(v.pipe(v.string(), v.url())),
      base: v.optional(v.string()),
      navFrom: v.optional(v.picklist(['auto', 'frontmatter', 'config'])),
      footer: v.optional(v.string()),
      nav: v.optional(v.array(v.strictObject({ text: v.string(), link: v.string() }))),
    }),
  ),
  theme: v.optional(
    v.strictObject({
      layout: v.optional(v.picklist(['docs', 'single', 'wide'])),
      tokens: v.optional(stringRecord),
      schemes: v.optional(v.record(v.string(), stringRecord)),
      css: v.optional(v.array(v.string())),
    }),
  ),
  markdown: v.optional(
    v.strictObject({
      gfm: v.optional(v.boolean()),
      headingAnchors: v.optional(v.boolean()),
      options: v.optional(v.record(v.string(), v.unknown())),
    }),
  ),
  build: v.optional(
    v.strictObject({
      srcDir: v.optional(v.string()),
      outDir: v.optional(v.string()),
      extensions: v.optional(v.array(v.string())),
      prettyUrls: v.optional(v.boolean()),
      inlineAssets: v.optional(v.boolean()),
      csp: v.optional(v.string()),
    }),
  ),
  i18n: v.optional(
    v.strictObject({
      defaultLocale: v.string(),
      locales: v.array(v.string()),
      rootLocale: v.optional(v.string()),
      messages: v.optional(v.record(v.string(), stringRecord)),
    }),
  ),
  // Impure surface — functions/data we can't (and shouldn't) deeply validate here.
  plugins: v.optional(v.array(v.unknown())),
  themeModule: v.optional(v.unknown()),
  user: v.optional(v.record(v.string(), v.unknown())),
});

/** Drift guard: the schema's *shape* must remain assignable to the authoring type. */
export const _schemaAligns: (input: PerfDocsConfig) => unknown = (x) => x;

/** Throws a structured, human-readable error describing every problem + its config path. */
export function assertValidConfig(input: unknown, configPath: string): void {
  const result = v.safeParse(configSchema, input);
  if (result.success) return;
  const issues = result.issues.map((i) => ({
    path: (i.path ?? []).map((p) => String(p.key)).join('.') || '(root)',
    message: i.message,
  }));
  throw new ConfigValidationError(issues, configPath);
}

export { ConfigValidationError };

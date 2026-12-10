/**
 * Hand-authored JSON Schema for `perfdocs.config.json` (and as IntelliSense for `.ts`).
 *
 * Mirrors `schema.ts` (the valibot runtime gate) but as a portable, dependency-free artifact the
 * editor understands. `perfdocs schema` writes it next to a project so users can add
 * `"$schema": "./perfdocs.schema.json"` to a JSON config. Keeping it separate (rather than
 * generating from valibot) avoids a new dependency and lets us add editor-only affordances
 * (markdown descriptions, examples, `additionalProperties:false` for typo highlighting).
 */
export const configJsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://perfdocs.dev/schema/config.json',
  title: 'PerfDocs config',
  description: 'Declarative configuration for a PerfDocs documentation site.',
  type: 'object',
  additionalProperties: false,
  properties: {
    site: {
      type: 'object',
      additionalProperties: false,
      properties: {
        title: { type: 'string', description: 'Human title shown in the header and <title>.' },
        description: { type: 'string' },
        url: {
          type: 'string',
          format: 'uri',
          description: 'Public origin; enables canonical/OG/absolute sitemap.',
        },
        base: {
          type: 'string',
          description: 'Sub-path the site is served under, e.g. /perfdocs/.',
        },
        navFrom: { type: 'string', enum: ['auto', 'frontmatter', 'config'], default: 'auto' },
        footer: { type: 'string', description: 'Footer text or HTML.' },
        nav: {
          type: 'array',
          items: {
            type: 'object',
            required: ['text', 'link'],
            additionalProperties: false,
            properties: { text: { type: 'string' }, link: { type: 'string' } },
          },
        },
      },
    },
    theme: {
      type: 'object',
      additionalProperties: false,
      properties: {
        layout: { type: 'string', enum: ['docs', 'single', 'wide'], default: 'docs' },
        tokens: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'Global CSS custom properties.',
        },
        schemes: {
          type: 'object',
          additionalProperties: false,
          properties: {
            light: { type: 'object', additionalProperties: { type: 'string' } },
            dark: { type: 'object', additionalProperties: { type: 'string' } },
          },
        },
        css: {
          type: 'array',
          items: { type: 'string' },
          description: 'CSS files (relative to config) inlined after the theme.',
        },
      },
    },
    markdown: {
      type: 'object',
      additionalProperties: false,
      properties: {
        gfm: { type: 'boolean', default: true },
        headingAnchors: { type: 'boolean', default: true },
        options: { type: 'object' },
      },
    },
    build: {
      type: 'object',
      additionalProperties: false,
      properties: {
        srcDir: { type: 'string', default: 'docs' },
        outDir: { type: 'string', default: 'dist' },
        extensions: { type: 'array', items: { type: 'string' }, default: ['.md'] },
        prettyUrls: { type: 'boolean', default: true },
        inlineAssets: {
          type: 'boolean',
          default: true,
          description: 'false → externalize CSS/JS to hashed files (strict CSP).',
        },
        csp: { type: 'string', description: 'Emitted as a Content-Security-Policy <meta>.' },
      },
    },
    i18n: {
      type: 'object',
      additionalProperties: false,
      required: ['defaultLocale', 'locales'],
      properties: {
        defaultLocale: { type: 'string' },
        locales: { type: 'array', items: { type: 'string' } },
        rootLocale: { type: 'string' },
        messages: {
          type: 'object',
          additionalProperties: { type: 'object', additionalProperties: { type: 'string' } },
        },
      },
    },
    plugins: {
      type: 'array',
      items: { type: 'object', required: ['name'] },
      description: 'Plugin instances (functions in .ts configs; not expressible in JSON).',
    },
    user: {
      type: 'object',
      description: 'Arbitrary data shared with plugins via ctx.config.user.',
    },
    $schema: { type: 'string', description: 'Points back at this schema for editor validation.' },
  },
} as const;

/** Stable string form for `perfdocs schema`. */
export function configSchemaJson(): string {
  return JSON.stringify(configJsonSchema, null, 2) + '\n';
}

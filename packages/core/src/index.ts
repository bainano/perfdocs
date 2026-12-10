/**
 * `@perfdocs/core` — public API surface.
 *
 * Everything a plugin author or programmatic consumer needs is re-exported here.
 * Internal helpers (slugify, token blocks, …) intentionally stay unexported so the
 * public contract stays small and stable.
 */
export { build } from './build.ts';
export { STANDARD_SLOTS } from './build.ts';
export type { BuildOptions, BuildResult } from './build.ts';

export { resolveConfig, mergeConfig, normalizeBase, defineConfig } from './config.ts';
export { assertValidConfig, ConfigValidationError, configSchema } from './schema.ts';
export { parseFrontmatter, frontmatterSchema, FrontmatterError } from './frontmatter.ts';
export {
  renderMarkdown,
  extractTitle,
  slugify,
  addHeadingAnchors,
  splitFrontmatter,
} from './markdown.ts';
export { composeCss, buildToc } from './render.ts';
export { configJsonSchema, configSchemaJson } from './json-schema.ts';
export { HookRegistry } from './hooks.ts';

export { DEFAULT_CONFIG } from './types.ts';
export type {
  LayoutName,
  DesignTokens,
  ThemeConfig,
  NavItem,
  NavGroup,
  SiteConfig,
  MarkdownConfig,
  BuildConfig,
  LocaleConfig,
  Frontmatter,
  PageMeta,
  PluginContext,
  HookMap,
  HookMode,
  HookRegistrar,
  HookHandler,
  Plugin,
  PerfDocsConfig,
  ResolvedConfig,
  TocItem,
  RenderContext,
  ThemeModule,
} from './types.ts';

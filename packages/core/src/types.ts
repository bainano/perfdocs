/**
 * `@perfdocs/core` — types facade.
 *
 * All public contracts live in the dependency-free `@perfdocs/types` shard (Stage 2.2). This
 * module re-exports them so `import { … } from '@perfdocs/core'` keeps working, and adds the
 * one piece of *runtime* config the engine needs: the default values.
 */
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
} from '@perfdocs/types';

import type { ResolvedConfig } from '@perfdocs/types';

/** Engine defaults. Applied by `mergeConfig` so the pipeline only ever sees a complete object. */
export const DEFAULT_CONFIG: Omit<ResolvedConfig, 'configPath'> = {
  site: { title: 'PerfDocs', base: '/', navFrom: 'auto' },
  theme: { layout: 'docs' },
  markdown: { gfm: true, headingAnchors: true },
  build: {
    srcDir: 'docs',
    outDir: 'dist',
    extensions: ['.md'],
    prettyUrls: true,
    inlineAssets: true,
  },
  plugins: [],
  user: {},
};

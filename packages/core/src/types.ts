/**
 * PerfDocs — public configuration & extension model.
 *
 * This file is the contract between the core engine and its users. Everything a
 * site or plugin can touch lives here, so "high customization without editing the
 * core source" is enforced by the type system, not by convention.
 *
 * Design principles encoded in these types:
 *  1. Config is declarative (plain data) — serializable, diffable, easy to document.
 *  2. Behaviour is imperative but isolated behind the Plugin hook API.
 *  3. Appearance is data: design tokens (CSS variables) + optional user CSS.
 */

// ---------------------------------------------------------------------------
// Theme (appearance as data)
// ---------------------------------------------------------------------------

/** A layout skeleton the active theme knows how to render. */
export type LayoutName = 'docs' | 'single' | 'wide';

/**
 * Raw CSS custom properties, e.g. `{ '--brand': '#5b8cff' }`.
 * Values are emitted verbatim into a `:root`/`[data-theme]` block AFTER the theme's
 * own defaults, so user overrides always win without touching the theme file.
 */
export type DesignTokens = Record<string, string>;

export interface ThemeConfig {
  /** Base layout skeleton. Defaults to the theme's own default. */
  layout?: LayoutName;
  /** Global light-mode token overrides (CSS custom properties). */
  tokens?: DesignTokens;
  /**
   * Per-color-scheme token overrides. Keys are scheme names understood by the
   * theme (`light` / `dark`). Lets a site retint light and dark independently.
   */
  schemes?: Record<'light' | 'dark', DesignTokens>;
  /**
   * Paths (resolved relative to the config file) to plain CSS files that are
   * inlined after the theme stylesheet. This is the documented escape hatch for
   * "extra beautification" that never modifies core or theme source.
   */
  css?: string[];
}

// ---------------------------------------------------------------------------
// Site / navigation
// ---------------------------------------------------------------------------

export interface NavItem {
  text: string;
  /** Absolute path within the built site, e.g. `/guide/getting-started`. */
  link: string;
}

export interface SiteConfig {
  /** Human title used in the header and as the default <title> suffix. */
  title: string;
  description?: string;
  /** Public origin if known, used for canonical/OG URLs (optional in Stage 1). */
  url?: string;
  /** Base path the site is served under, e.g. `/perfdocs/`. Defaults to `/`. */
  base?: string;
  /** Top navigation. If omitted it is derived from `nav.from`. */
  nav?: NavItem[];
  /**
   * How to derive navigation. `auto` walks the source tree; Stage 2 adds
   * frontmatter- and config-driven ordering.
   */
  navFrom?: 'auto' | 'frontmatter' | 'config';
  /** Footer text or HTML shown under the content area. */
  footer?: string;
}

// ---------------------------------------------------------------------------
// Markdown
// ---------------------------------------------------------------------------

export interface MarkdownConfig {
  /** Enable GitHub-Flavored Markdown (tables, task lists, strikethrough). */
  gfm?: boolean;
  /** Add heading anchors + self-links for deep-linking. */
  headingAnchors?: boolean;
  /**
   * Extra options forwarded to the underlying parser. Kept open-ended so power
   * users can reach parser features without a core release.
   */
  options?: Record<string, unknown>;
  /** Stage 2: `remarkPlugins`, `rehypePlugins` for the unified AST pipeline. */
}

// ---------------------------------------------------------------------------
// Build / IO
// ---------------------------------------------------------------------------

export interface BuildConfig {
  /** Source directory holding markdown content, relative to root. Default `docs`. */
  srcDir?: string;
  /** Output directory, relative to root. Default `dist`. */
  outDir?: string;
  /** File extensions treated as content pages. Default `['.md']`. */
  extensions?: string[];
  /** Emit pretty URLs (`/guide/x/index.html`) instead of `/guide/x.html`. */
  prettyUrls?: boolean;
}

// ---------------------------------------------------------------------------
// Plugin / hook system (the extension surface)
// ---------------------------------------------------------------------------

/** Metadata for a single content page, available to plugins during build. */
export interface PageMeta {
  /** Repo-relative source path, e.g. `docs/guide/x.md`. */
  srcPath: string;
  /** Public route (no base), e.g. `/guide/x`. */
  route: string;
  /** Extracted page title (first h1 or filename). */
  title: string;
  /** Raw markdown source before rendering. */
  raw: string;
  /** Rendered HTML body after markdown + transform hooks. */
  html: string;
  /** Parsed frontmatter, if present (Stage 2 fills this in). */
  frontmatter: Record<string, unknown>;
}

/** Context handed to plugins once, so they can register hooks / read config. */
export interface PluginContext {
  readonly config: ResolvedConfig;
  readonly root: string;
  readonly hooks: HookRegistrar;
  /** Log a prefixed message — keeps plugin output attributable. */
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
}

/**
 * Hook map. Each hook declares:
 *  - `payload`: the argument the handler receives (use `void` for none).
 *  - `result`:  what it returns.
 *  - `mode`:
 *      'waterfall' → result REPLACES/patches the carried value (chain of edits).
 *                    Returning `void` means "leave unchanged".
 *      'collect'   → results are ACCUMULATED in plugin order (e.g. <head> snippets).
 * Stage 2/3 widen this map; the runner is generic over its keys, so adding a hook
 * is purely additive and never breaks existing plugins.
 */
export interface HookMap {
  /** Fired once before content is discovered. */
  'build:start': { payload: void; result: void; mode: 'collect' };
  /** Transform raw markdown before it becomes HTML. */
  'markdown:transform': {
    payload: { page: PageMeta; raw: string };
    result: string | void;
    mode: 'waterfall';
  };
  /** Transform rendered HTML body (post-markdown). */
  'html:transform': {
    payload: { page: PageMeta; html: string };
    result: string | void;
    mode: 'waterfall';
  };
  /**
   * Replace the default Markdown→HTML renderer.
   *
   * Semantics: waterfall with seed `''`. If a plugin returns a non-empty string, the
   * engine uses it verbatim and skips `renderMarkdown()`. This is how
   * `@perfdocs/plugin-mdx` slots in a unified/remark/rehype AST pipeline WITHOUT the
   * core carrying any heavy deps — the renderer is an ordinary plugin.
   */
  'markdown:render': {
    payload: { page: PageMeta; raw: string; config: ResolvedConfig };
    result: string | void;
    mode: 'waterfall';
  };
  /** Inject extra markup into <head>. */
  'html:head': {
    payload: { page: PageMeta };
    result: string | string[] | void;
    mode: 'collect';
  };
  /** Add/override attributes on the root <html> element (e.g. data-theme, class). */
  'html:attrs': {
    payload: { page?: PageMeta };
    result: Record<string, string> | void;
    mode: 'merge';
  };
  /** Inject markup just after the opening <body> tag (banners, scripts). */
  'body:prepend': {
    payload: { page: PageMeta };
    result: string | void;
    mode: 'collect';
  };
}

/** Declares the merge strategy alongside waterfall/collect. */
export type HookMode = 'waterfall' | 'collect' | 'merge';

/** The typed registration surface plugins use. */
export interface HookRegistrar {
  on<K extends keyof HookMap>(hook: K, fn: HookHandler<K>): () => void;
}

export type HookHandler<K extends keyof HookMap> = [HookMap[K]['payload']] extends [void]
  ? () => HookMap[K]['result'] | Promise<HookMap[K]['result']>
  : (payload: HookMap[K]['payload']) => HookMap[K]['result'] | Promise<HookMap[K]['result']>;

export interface Plugin {
  name: string;
  setup?(ctx: PluginContext): void | Promise<void>;
}

// ---------------------------------------------------------------------------
// Root config
// ---------------------------------------------------------------------------

export interface PerfDocsConfig {
  site?: SiteConfig;
  theme?: ThemeConfig;
  markdown?: MarkdownConfig;
  build?: BuildConfig;
  plugins?: Plugin[];
  /**
   * Arbitrary user data shared with plugins via `ctx.config.user`.
   * The escape hatch that prevents "I need the core to expose X" feature pressure.
   */
  user?: Record<string, unknown>;
}

/** Config after defaults are applied. */
export interface ResolvedConfig {
  site: Required<Pick<SiteConfig, 'title' | 'base' | 'navFrom'>> & SiteConfig;
  theme: ThemeConfig;
  markdown: Required<Omit<MarkdownConfig, 'options'>> & Pick<MarkdownConfig, 'options'>;
  build: Required<BuildConfig>;
  plugins: Plugin[];
  user: Record<string, unknown>;
  /** Absolute path of the config file (or the root when built programmatically). */
  configPath: string;
}

// ---------------------------------------------------------------------------
// Theme module contract (what a theme package must provide)
// ---------------------------------------------------------------------------

/** Table-of-contents entry for the current page. */
export interface TocItem {
  level: number;
  text: string;
  id: string;
}

/** Everything a theme needs to render a full HTML document. Theme-agnostic core
 *  passes this in; it never assumes a particular theme layout. */
export interface RenderContext {
  page: PageMeta;
  config: ResolvedConfig;
  /** Fully composed CSS (theme base + user CSS + token overrides), ready to inline. */
  css: string;
  /** Collected <head> snippets from plugins. */
  head: string;
  /** Merged <html> attributes from plugins + engine. */
  htmlAttrs: Record<string, string>;
  /** Collected body-prepended markup. */
  bodyPrepend: string;
  /** Derived navigation (site nav or file tree). */
  nav: NavItem[];
  /** Current page <title> (with site suffix already applied). */
  title: string;
  /** In-page table of contents (h2/h3). */
  toc: TocItem[];
  /** Base-prefixed URLs the theme links against. */
  urls: { home: string; current: string };
}

/** Shape of `@perfdocs/theme-*` default export. */
export interface ThemeModule {
  name: string;
  /** Base stylesheet string (design tokens + structural CSS) to inline. */
  css(): string;
  /** Render a complete HTML document. */
  render(ctx: RenderContext): string;
}

export const DEFAULT_CONFIG: Omit<ResolvedConfig, 'configPath'> = {
  site: { title: 'PerfDocs', base: '/', navFrom: 'auto' },
  theme: { layout: 'docs' },
  markdown: { gfm: true, headingAnchors: true },
  build: {
    srcDir: 'docs',
    outDir: 'dist',
    extensions: ['.md'],
    prettyUrls: true,
  },
  plugins: [],
  user: {},
};

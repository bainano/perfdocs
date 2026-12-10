/**
 * `@perfdocs/types` — the dependency-free public contract for the entire system.
 *
 * Split out of `@perfdocs/core` (Stage 2.2) so themes, plugins and tooling can depend on the
 * types alone without pulling the engine. `core` re-exports these and adds runtime defaults.
 * This package MUST stay free of runtime imports and of any other `@perfdocs/*` package.
 *
 * Design principles encoded here:
 *  1. Config is declarative data — serializable, diffable, easy to document.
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
 * Emitted verbatim into a `:root`/`[data-scheme]` block AFTER the theme's own defaults,
 * so user overrides always win without touching the theme file.
 */
export type DesignTokens = Record<string, string>;

export interface ThemeConfig {
  /** Base layout skeleton. Defaults to the theme's own default. */
  layout?: LayoutName;
  /** Global token overrides (CSS custom properties), applied to every scheme. */
  tokens?: DesignTokens;
  /**
   * Per-color-scheme token overrides. Lets a site retint light and dark independently.
   */
  schemes?: Record<'light' | 'dark', DesignTokens>;
  /**
   * Paths (resolved relative to the config file) to plain CSS files inlined after the
   * theme stylesheet — the documented escape hatch for "extra beautification".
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

/** A named group of nav items (used by sidebar sections; Stage 2.5). */
export interface NavGroup {
  text: string;
  items: NavItem[];
}

export interface SiteConfig {
  /** Human title used in the header and as the default <title> suffix. */
  title: string;
  description?: string;
  /** Public origin if known, used for canonical/OG URLs. */
  url?: string;
  /** Base path the site is served under, e.g. `/perfdocs/`. Defaults to `/`. */
  base?: string;
  /** Top navigation. If omitted it is derived from `navFrom`. */
  nav?: NavItem[];
  /**
   * How to derive navigation.
   *  - `auto` walks the source tree (default).
   *  - `frontmatter` orders sections/pages by `order` fields in frontmatter.
   *  - `config` uses `nav`/explicit ordering only.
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
  /** Extra options forwarded to the underlying parser (open-ended on purpose). */
  options?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Build / IO
// ---------------------------------------------------------------------------

export interface BuildConfig {
  /** Source directory holding content pages, relative to root. Default `docs`. */
  srcDir?: string;
  /** Output directory, relative to root. Default `dist`. */
  outDir?: string;
  /** File extensions treated as content pages. Default `['.md']`. */
  extensions?: string[];
  /** Emit pretty URLs (`/guide/x/index.html`) instead of `/guide/x.html`. */
  prettyUrls?: boolean;
  /**
   * Inline the composed stylesheet into each page's `<style>` (default `true`, zero-request
   * portable output). Set `false` to externalize it to `assets/perfdocs.css` and link it instead —
   * the prerequisite for a strict CSP that omits `style-src 'unsafe-inline'`.
   */
  inlineAssets?: boolean;
  /**
   * When set, emitted as a `<meta http-equiv="Content-Security-Policy">` in every page. Intended
   * to be paired with `inlineAssets: false`. The theme's tiny scheme script and plugin snippets
   * are inline, so a fully strict CSP also needs them externalized — see ADR-0012.
   */
  csp?: string;
}

// ---------------------------------------------------------------------------
// i18n (Stage 2.6 scaffolding)
// ---------------------------------------------------------------------------

export interface LocaleConfig {
  /** BCP-47 tag for the default locale, e.g. `en`. */
  defaultLocale: string;
  /** Locales to build. Each becomes a `/tag/` path segment (unless `rootLocale`). */
  locales: string[];
  /** Which locale lives at the site root (no path prefix). Defaults to defaultLocale. */
  rootLocale?: string;
  /** Per-locale UI string overrides merged over the theme's base strings. */
  messages?: Record<string, Record<string, string>>;
}

// ---------------------------------------------------------------------------
// Frontmatter (per-page metadata; validated at build time — Stage 3.1)
// ---------------------------------------------------------------------------

/**
 * Structured page metadata read from the `--- … ---` block. Unknown keys are preserved
 * (so authors can attach custom data plugins read), but the known keys are type-checked.
 */
export interface Frontmatter {
  title?: string;
  sidebarTitle?: string;
  description?: string;
  /** Sort weight for `navFrom: 'frontmatter'` (lower first). */
  order?: number;
  /** When true, the page is skipped entirely (not rendered/written). */
  draft?: boolean;
  /** Per-page layout override. */
  layout?: LayoutName;
  tags?: string[];
  image?: string;
  /** Author-defined extras survive round-trip to plugins. */
  [key: string]: unknown;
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
  /** Parsed frontmatter, if present. */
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
 * Hook map. Each hook declares `payload`, `result` and `mode`:
 *  - `waterfall`: result replaces/patches the carried value; `void` = no change.
 *  - `collect`:   results accumulated in plugin order (e.g. <head> snippets).
 *  - `merge`:     returned records shallow-merge, later wins (e.g. <html> attrs).
 * Adding a hook is purely additive; the runner is generic over these keys.
 */
export interface HookMap {
  /** Fired once before content is discovered. */
  'build:start': { payload: void; result: void; mode: 'collect' };
  /** Fired once after every page is rendered, before returning — for sitemap/RSS/search index. */
  'build:end': {
    payload: { config: ResolvedConfig; outDir: string; root: string; pages: PageMeta[] };
    result: void;
    mode: 'collect';
  };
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
   * Replace the default Markdown→HTML renderer (waterfall, seed `''`).
   * A non-empty return means the engine skips its built-in renderer. This is how
   * `@perfdocs/plugin-mdx` provides a unified/remark/rehype pipeline without the core
   * carrying heavy deps.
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
  /**
   * Fill a named theme slot (Stage 3.2). The engine resolves a fixed set of standard slot
   * names per page and exposes them on `RenderContext.slots`; plugins contribute markup by
   * returning for the slot(s) they care about (return `void` to skip). Themes render slots at
   * well-known positions, so custom chrome (widgets, skip-links, banners) needs no theme edits.
   */
  'slot:fill': {
    payload: { page: PageMeta; slot: string };
    result: string | void;
    mode: 'collect';
  };
}

/** The composition strategy for a hook. */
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
  i18n?: LocaleConfig;
  plugins?: Plugin[];
  /**
   * Provide an entirely custom theme (a `ThemeModule`). When set, it replaces the theme the
   * CLI would otherwise inject (`@perfdocs/theme-default`) — proof that themes are ordinary,
   * swappable packages, not privileged core internals.
   */
  themeModule?: ThemeModule;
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
  build: Required<Omit<BuildConfig, 'csp'>> & { csp?: string };
  i18n?: LocaleConfig;
  plugins: Plugin[];
  themeModule?: ThemeModule;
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

/** Everything a theme needs to render a full HTML document (data in → HTML out). */
export interface RenderContext {
  page: PageMeta;
  config: ResolvedConfig;
  /** Fully composed CSS (theme base + user CSS + token overrides), ready to inline. */
  css: string;
  /**
   * Externalized asset URLs. Present when `config.build.inlineAssets === false`: `cssHref` is the
   * base-prefixed path to the emitted stylesheet, which themes SHOULD link instead of inlining
   * `<style>`. Themes must fall back to inlining `ctx.css` when `cssHref` is absent.
   */
  assets?: { cssHref?: string };
  /** Collected <head> snippets from plugins. */
  head: string;
  /** Merged <html> attributes from plugins + engine. */
  htmlAttrs: Record<string, string>;
  /** Collected body-prepended markup. */
  bodyPrepend: string;
  /** Derived navigation (site nav or file tree). */
  nav: NavItem[];
  /** Resolved theme slots (name → markup), populated by plugins via the `slot:fill` hook. */
  slots: Record<string, string>;
  /** Current page <title> (with site suffix already applied). */
  title: string;
  /** In-page table of contents (h2/h3). */
  toc: TocItem[];
  /** Base-prefixed URLs the theme links against. */
  urls: { home: string; current: string };
  /**
   * i18n helpers, present when `config.i18n` is set. `t(key, fallback)` resolves UI strings
   * from locale messages; themes MUST pass an English fallback so a missing translation is
   * never a broken page.
   */
  i18n?: { locale: string; t: (key: string, fallback: string) => string };
}

/** Shape of `@perfdocs/theme-*` default export. */
export interface ThemeModule {
  name: string;
  /** Base stylesheet string (design tokens + structural CSS) to inline. */
  css(): string;
  /** Render a complete HTML document. */
  render(ctx: RenderContext): string;
}

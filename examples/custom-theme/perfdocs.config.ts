import { defineConfig } from '@perfdocs/core';
import { mdx } from '@perfdocs/plugin-mdx';
import themeMinimal from '@perfdocs/theme-minimal';

/**
 * This site now uses `@perfdocs/theme-minimal` — a real, publishable theme package — instead of
 * an inline `ThemeModule`. Identical behavior, but it demonstrates the packaging path: a theme is
 * just a dependency you install and drop into `config.themeModule`. Nothing in the core changed.
 */
export default defineConfig({
  site: {
    title: 'Minimal',
    description: 'A custom-theme example — same engine, different skin (packaged theme).',
  },
  themeModule: themeMinimal,
  plugins: [mdx()],
});

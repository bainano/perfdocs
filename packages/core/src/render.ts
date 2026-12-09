import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ResolvedConfig, TocItem, DesignTokens } from './types.ts';

/**
 * Compose the final stylesheet from three ordered layers. Later layers win, so users can
 * override anything without editing the theme (this is the documented theming ladder):
 *
 *   1. theme base CSS          — tokens (light + dark) + structural rules
 *   2. user CSS files          — config.theme.css[], inlined verbatim (additive beautification)
 *   3. token overrides         — config.theme.tokens (global) + theme.schemes.{light,dark}
 *
 * Everything is inlined into a single <style> so a built site is portable with zero
 * asset requests — matching the "lightweight" goal.
 */
export async function composeCss(config: ResolvedConfig, themeCss: string): Promise<string> {
  const configDir = path.dirname(config.configPath);

  const userCss: string[] = [];
  for (const rel of config.theme.css ?? []) {
    const abs = path.isAbsolute(rel) ? rel : path.resolve(configDir, rel);
    try {
      userCss.push(await readFile(abs, 'utf8'));
    } catch {
      throw new Error(`theme.css: could not read stylesheet "${rel}" (resolved: ${abs})`);
    }
  }

  const layers = [
    themeCss.trim(),
    userCss.join('\n\n'),
    tokenBlock(':root', config.theme.tokens),
    tokenBlock(":root[data-scheme='dark']", config.theme.schemes?.dark),
    tokenBlock(":root[data-scheme='light']", config.theme.schemes?.light),
  ].filter(Boolean);

  return layers.join('\n\n');
}

function tokenBlock(selector: string, tokens: DesignTokens | undefined): string {
  if (!tokens) return '';
  const entries = Object.entries(tokens).filter(([, v]) => v != null && v !== '');
  if (entries.length === 0) return '';
  const body = entries.map(([k, v]) => `  ${k}: ${v};`).join('\n');
  return `${selector} {\n${body}\n}`;
}

/**
 * Build an in-page table of contents from h2/h3 in the rendered body. Matches the
 * slugs that addHeadingAnchors() assigned in markdown.ts.
 */
export function buildToc(html: string): TocItem[] {
  const items: TocItem[] = [];
  const re = /<h([23])(?:\s[^>]*)?\sid="([^"]+)"[^>]*>(.*?)<\/h\1>/gs;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const level = Number(m[1]);
    const id = m[2] ?? '';
    const text = (m[3] ?? '')
      .replace(/<[^>]+>/g, '')
      .replace(/^#/, '')
      .trim();
    if (id && text) items.push({ level, text, id });
  }
  return items;
}

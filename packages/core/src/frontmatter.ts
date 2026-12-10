/**
 * Frontmatter validation (Stage 3.1) — "content collections", lightweight edition.
 *
 * We validate the *known* keys' types while preserving unknown keys, so a page's `--- block`
 * can carry author-defined data that plugins read via `page.frontmatter`. A malformed known
 * key produces a precise, file-annotated error rather than silently confusing the build.
 */
import * as v from 'valibot';
import type { Frontmatter } from './types.ts';

const layout = v.picklist(['docs', 'single', 'wide']);

export const frontmatterSchema = v.looseObject({
  title: v.optional(v.string()),
  sidebarTitle: v.optional(v.string()),
  description: v.optional(v.string()),
  order: v.optional(v.number()),
  draft: v.optional(v.boolean()),
  layout: v.optional(layout),
  tags: v.optional(v.array(v.string())),
  image: v.optional(v.string()),
});

export class FrontmatterError extends Error {
  srcPath: string;
  issues: Array<{ key: string; message: string }>;
  constructor(srcPath: string, issues: Array<{ key: string; message: string }>) {
    super(
      `Invalid frontmatter in ${srcPath}:\n${issues
        .map((i) => `  • ${i.key}: ${i.message}`)
        .join('\n')}`,
    );
    this.name = 'FrontmatterError';
    this.srcPath = srcPath;
    this.issues = issues;
  }
}

/** Validate raw frontmatter and return a typed object (unknown keys preserved). */
export function parseFrontmatter(data: Record<string, unknown>, srcPath: string): Frontmatter {
  const result = v.safeParse(frontmatterSchema, data);
  if (result.success) return result.output as Frontmatter;
  const issues = result.issues.map((i) => ({
    key: (i.path ?? []).map((p) => String(p.key)).join('.') || '(root)',
    message: i.message,
  }));
  throw new FrontmatterError(srcPath, issues);
}

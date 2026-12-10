import { defineConfig } from 'vitest/config';

/**
 * Fixture-driven tests (ADR-0006 §8). The value of a static generator lives in its OUTPUT,
 * so we assert on produced HTML/structures rather than internal calls. Tests import each
 * package's source directly (`../src/…`) — this is a zero-build repo, and it keeps the suite
 * runnable without any pre-compilation step.
 */
export default defineConfig({
  test: {
    include: ['packages/**/test/**/*.test.ts'],
    environment: 'node',
    // Node type-stripping runs our `.ts` imports; no transform beyond esbuild's default.
    pool: 'forks',
  },
});

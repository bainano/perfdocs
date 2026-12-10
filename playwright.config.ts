import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests for PerfDocs: they run the actual CLI (build + preview) and drive the built
 * site in a real browser, so the plugin-injected UI (search, tabs, scheme toggle) and strict-CSP
 * asset loading are verified as *served and executed*, not just generated. Wired into CI as a
 * separate, currently non-blocking job.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  webServer: {
    // Build the first-party example with the CLI, then serve it — self-contained for CI and local.
    command:
      'node packages/cli/bin.ts build --root examples/first-party && node packages/cli/bin.ts preview --root examples/first-party --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

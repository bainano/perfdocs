import { test, expect } from '@playwright/test';

/**
 * Exercises the first-party plugin suite AS SHIPPED — the index, tabs, analytics, and the
 * strict-CSP externalized assets all have to actually work in a browser.
 */

test('home renders content and the search UI', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('First-Party Plugins');
  await expect(page.locator('.pd-search-input')).toBeVisible();
});

test('local search returns a result from the build-time index', async ({ page }) => {
  await page.goto('/');
  await page.locator('.pd-search-input').fill('plausible');
  await expect(page.locator('.pd-search-hit').first()).toBeVisible({ timeout: 5000 });
});

test('tabs switch panels client-side', async ({ page }) => {
  await page.goto('/');
  const group = page.locator('[data-pd-tabs]').first();
  await group.locator('.pd-tab', { hasText: 'pnpm' }).click();
  await expect(
    group.locator('.pd-tabpanel.is-active').filter({ hasText: 'pnpm add' }),
  ).toBeVisible();
});

test('scheme toggle flips data-scheme', async ({ page }) => {
  await page.goto('/');
  const initial = await page.locator('html').getAttribute('data-scheme');
  await page.locator('#pd-scheme-toggle').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-scheme', initial ?? '');
});

test('strict CSP meta is emitted and no inline styles are present', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1);
  // inlineAssets:false extracts every <style> → none remain in the document.
  await expect(page.locator('style')).toHaveCount(0);
});

import { test, expect } from './fixtures';

// The rest of the suite: passing tests on a slow page. With the 'deferred'
// strategy, retries wait behind these, which gives the backend time to recover.
for (let n = 1; n <= 8; n++) {
  test(`catalog page ${n} loads`, async ({ page }) => {
    await page.goto(`/catalog/${n}`);
    await expect(page.getByRole('heading')).toHaveText(`Catalog page ${n}`);
  });
}

import { test, expect } from '@playwright/test';
test('customer sees their orders', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('listitem')).toHaveCount(2);
});

// Project "broad-regex": retries: [{ count: 2, condition: /timeout|timed out/i }]
// A tempting rule ("retry timeouts") that also matches product bugs.
import { test, expect } from '@playwright/test';

test('missing element matches a timeout rule', async ({ page }) => {
  // The product never shows the confirmation: a real bug.
  await page.setContent('<h1>Checkout</h1><p>Payment failed</p>');
  await expect(page.getByText('Order placed')).toBeVisible({ timeout: 500 });
});

test('wrong text matches a timeout rule', async ({ page }) => {
  await page.setContent('<span id="total">54.99</span>');
  await expect(page.locator('#total')).toHaveText('50.00', { timeout: 500 });
});

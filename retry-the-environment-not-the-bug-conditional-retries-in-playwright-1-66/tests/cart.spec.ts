import { test, expect } from './fixtures';

const BOOK = { name: 'Testing book', price: 30 };
const MUG = { name: 'Mug', price: 20 };

test('cart lists the seeded items', async ({ page, seedCart }) => {
  // The seed API answers 503 once: an environment blip.
  const cartId = await seedCart({ items: [BOOK, MUG], failFirst: 1 });

  await page.goto(`/cart/${cartId}`);
  await expect(page.getByRole('listitem')).toHaveText(['Testing book - 30.00', 'Mug - 20.00']);
});

test('discount shows on the first view', async ({ page, seedCart }) => {
  // Product bug that only shows on the first view of a cart.
  const cartId = await seedCart({ items: [BOOK, MUG], discountPercent: 10 });

  await page.goto(`/cart/${cartId}`);
  await expect(page.getByTestId('discount')).toHaveText('5.00');
});

test('shipping is free from 50', async ({ page, seedCart }) => {
  // Product bug on every run: the cart is exactly 50.
  const cartId = await seedCart({ items: [BOOK, MUG] });

  await page.goto(`/cart/${cartId}`);
  await expect(page.getByTestId('shipping')).toHaveText('0.00');
});

test('cart can be seeded while the backend restarts', async ({ page, seedCart }) => {
  // The backend is down for 3 seconds from the first seed call.
  const cartId = await seedCart({ items: [BOOK], restartMs: 3_000 });

  await page.goto(`/cart/${cartId}`);
  await expect(page.getByTestId('total')).toHaveText('34.99');
});

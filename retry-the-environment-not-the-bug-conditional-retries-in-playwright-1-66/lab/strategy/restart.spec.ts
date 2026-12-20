import { test, expect } from '../../tests/fixtures';

// The backend is down for 3 seconds from the first seed call.
test('seed during a backend restart', async ({ seedCart }) => {
  expect(await seedCart({ items: [{ name: 'Mug', price: 20 }], restartMs: 3_000 })).toBeGreaterThan(0);
});

// The rest of the suite: 8 passing tests of about 0.5 s each.
for (let n = 1; n <= 8; n++) {
  test(`catalog page ${n}`, async ({ request }) => {
    expect((await request.get(`/catalog/${n}`)).ok()).toBe(true);
  });
}

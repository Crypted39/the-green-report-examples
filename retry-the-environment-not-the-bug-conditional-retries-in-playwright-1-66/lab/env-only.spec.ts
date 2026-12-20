// Project "env-only": retries: [{ count: 2, condition: /\[env\]|ECONNREFUSED/ }]
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test as base, expect } from '@playwright/test';
import { EnvError, envFailure, productFailure } from './helpers';

const test = base.extend<{ brokenFixture: void }>({
  brokenFixture: async ({}, use) => {
    envFailure();
    await use();
  },
});

test('product failure gets no retries', () => {
  productFailure();
});

test('env failure gets the rule count', () => {
  envFailure();
});

test('env failure then pass is flaky', ({}, testInfo) => {
  if (testInfo.retry === 0) envFailure();
});

test('testInfo.retry counts attempts', ({}, testInfo) => {
  // Fails with an env error until the 3rd attempt, and checks the counter.
  testInfo.annotations.push({ type: 'retry', description: String(testInfo.retry) });
  if (testInfo.retry < 2) envFailure();
  expect(testInfo.retry).toBe(2);
});

test('env then product: latest failure decides', ({}, testInfo) => {
  if (testInfo.retry === 0) envFailure();
  productFailure();
});

test('product then env: no second chance', ({}, testInfo) => {
  if (testInfo.retry === 0) productFailure();
  envFailure();
});

test('env error thrown in a fixture', ({ brokenFixture }) => {});

test.describe('env error in beforeAll', () => {
  test.beforeAll(() => envFailure());
  test('test under a failing beforeAll', () => {});
});

test('tag in a custom expect message', () => {
  const status = 503;
  expect(status, '[env] seed API status').toBeLessThan(500);
});

test('tag only in error.cause', () => {
  throw new Error('could not prepare the cart', { cause: new EnvError('seed API returned 503') });
});

test('thrown string, not an Error', () => {
  throw '[env] seed API returned 503';
});

test('soft product failure plus env error', ({}, testInfo) => {
  expect.soft(4.99, 'shipping for a cart of 50').toBe(0);
  if (testInfo.retry === 0) envFailure();
});

test('test timeout is not tagged', async () => {
  test.setTimeout(500);
  await new Promise((r) => setTimeout(r, 2_000));
});

test('raw connection refused from request', async ({ request }) => {
  // Nothing listens on port 1. The message is Playwright's own, untagged.
  await request.get('http://127.0.0.1:1/api/seed');
});

// A dependency that accepts the connection and never answers.
const servers: http.Server[] = [];
async function hangingServer() {
  const server = http.createServer(() => {});
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/seed`;
}
test.afterEach(() => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    server.close();
  }
});

test('hanging request ends as a test timeout', async ({ request }) => {
  test.setTimeout(1_000);
  await request.get(await hangingServer());
});

test('hanging request with its own timeout', async ({ request }) => {
  test.setTimeout(5_000);
  await request.get(await hangingServer(), { timeout: 500 }).catch((error: Error) => {
    throw new EnvError(`seed API unreachable: ${error.message}`);
  });
});

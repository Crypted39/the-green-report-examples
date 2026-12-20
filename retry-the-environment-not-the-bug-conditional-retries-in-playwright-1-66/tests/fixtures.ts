import { test as base, expect } from '@playwright/test';

/**
 * A failure caused by the test environment, not by the product.
 *
 * The "[env]" tag in the message is the contract with playwright.config.ts:
 * the retry rule matches on it. Playwright reports the message as
 * "EnvError: [env] ...", so match the tag anywhere, not with ^.
 */
export class EnvError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(`[env] ${message}`, options);
    this.name = 'EnvError';
  }
}

type Item = { name: string; price: number };

type SeedOptions = {
  items: Item[];
  discountPercent?: number;
  // Fault injection for the demo, passed through to the fake backend.
  failFirst?: number;
  restartMs?: number;
};

export const test = base.extend<{ seedCart: (options: SeedOptions) => Promise<number> }>({
  seedCart: async ({ request }, use, testInfo) => {
    // One key per test, shared by all of its attempts.
    const key = [testInfo.project.name, ...testInfo.titlePath].join(' > ');

    await use(async (options) => {
      // An explicit timeout, shorter than the test timeout: a hanging backend
      // then fails here as an EnvError instead of as an untagged
      // "Test timeout of 30000ms exceeded", which the retry rule ignores.
      const res = await request
        .post('/api/seed', { data: { key, ...options }, timeout: 10_000 })
        .catch((error: Error) => {
          throw new EnvError(`seed API unreachable: ${error.message}`);
        });

      // 5xx: the environment is unhealthy. Retryable.
      if (res.status() >= 500) {
        throw new EnvError(`seed API returned ${res.status()}: ${await res.text()}`);
      }
      // Anything else that is not 201 means the test sent bad data: our bug.
      // A plain assertion, so it is not retried.
      expect(res.status(), 'seed API rejected the request').toBe(201);
      return (await res.json()).cartId;
    });
  },
});

export { expect };

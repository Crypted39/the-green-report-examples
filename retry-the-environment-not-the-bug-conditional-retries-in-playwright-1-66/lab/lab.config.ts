import { defineConfig } from '@playwright/test';

// Most lab tests fail on purpose. scripts/verify.mjs runs this config and
// checks how many attempts each test got.
const ENV = /\[env\]/;

export default defineConfig({
  testDir: '.',
  workers: 1,
  reporter: [['list']],
  projects: [
    {
      name: 'env-only',
      testMatch: 'env-only.spec.ts',
      retries: [{ count: 2, condition: /\[env\]|ECONNREFUSED/ }],
    },
    {
      name: 'anchored',
      testMatch: 'anchored.spec.ts',
      retries: [{ count: 2, condition: /^\[env\]/ }],
    },
    {
      name: 'by-name',
      testMatch: 'anchored.spec.ts',
      retries: [{ count: 2, condition: /^EnvError: / }],
    },
    {
      name: 'largest-wins',
      testMatch: 'largest-wins.spec.ts',
      retries: [{ count: 1 }, { count: 3, condition: ENV }],
    },
    {
      name: 'describe-configure',
      testMatch: 'describe-configure.spec.ts',
      retries: 0,
    },
    {
      name: 'serial',
      testMatch: 'serial.spec.ts',
      retries: [{ count: 2, condition: ENV }],
    },
    {
      name: 'broad-regex',
      testMatch: 'broad-regex.spec.ts',
      retries: [{ count: 2, condition: /timeout|timed out/i }],
    },
  ],
});

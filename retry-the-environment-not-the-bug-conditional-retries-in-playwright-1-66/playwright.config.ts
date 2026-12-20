import { defineConfig } from '@playwright/test';

// Failures that mean "the environment hiccuped", not "the product is broken".
// "[env]" is the tag EnvError puts in its message (tests/fixtures.ts). The
// other two are transport errors that Playwright's request client reports.
// The regex is matched against the whole error message, which for an
// assertion includes Expected/Received/Timeout and the call log: keep it narrow.
const ENV_FAILURE = /\[env\]|ECONNRESET|socket hang up/;

export default defineConfig({
  testDir: 'tests',
  // One worker keeps the order of tests and retries easy to follow.
  workers: 1,
  // No entry without a condition: a failure that matches nothing gets 0 retries.
  retries: [{ count: 2, condition: ENV_FAILURE }],
  // A retry waits behind the tests that have not run yet, which gives the
  // environment time to recover. The default, 'immediate', retries right away.
  retryStrategy: 'deferred',
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:3456',
  },
  webServer: {
    command: 'node app/server.mjs',
    url: 'http://127.0.0.1:3456/health',
    // A fresh server per run resets the fault-injection counters.
    reuseExistingServer: false,
  },
});

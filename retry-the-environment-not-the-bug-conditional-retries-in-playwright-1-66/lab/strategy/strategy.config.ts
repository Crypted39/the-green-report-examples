import { defineConfig } from '@playwright/test';

// Same rule, three strategies: RETRY_STRATEGY=immediate|deferred|isolated.
const strategy = (process.env.RETRY_STRATEGY ?? 'immediate') as 'immediate' | 'deferred' | 'isolated';

export default defineConfig({
  testDir: '.',
  workers: 1,
  retries: [{ count: 2, condition: /\[env\]/ }],
  retryStrategy: strategy,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:3456' },
  webServer: {
    command: 'node ../../app/server.mjs',
    url: 'http://127.0.0.1:3456/health',
    reuseExistingServer: false,
  },
});

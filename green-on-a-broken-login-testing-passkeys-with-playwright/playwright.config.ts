import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3470' },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    // The CDP authenticator only exists in Chromium.
    { name: 'firefox', use: devices['Desktop Firefox'], testIgnore: /\.cdp\.spec/ },
    { name: 'webkit', use: devices['Desktop Safari'], testIgnore: /\.cdp\.spec/ },
  ],
  webServer: {
    command: 'node app/server.mjs',
    url: 'http://localhost:3470/health',
    reuseExistingServer: false,
  },
});

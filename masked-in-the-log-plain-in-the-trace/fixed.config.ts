import { defineConfig } from '@playwright/test';

// Logs in once in globalSetup (not traced, not in the report) and logs out in globalTeardown.
export default defineConfig({
  testDir: 'fixed',
  globalSetup: './fixed/global-setup.ts',
  globalTeardown: './fixed/global-teardown.ts',
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: 'http://localhost:4321',
    trace: 'on',
    storageState: '.auth/user.json',
  },
  webServer: { command: 'node server.js', url: 'http://localhost:4321/login', reuseExistingServer: true },
});

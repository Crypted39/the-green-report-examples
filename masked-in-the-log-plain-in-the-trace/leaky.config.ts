import { defineConfig } from '@playwright/test';

// Logs in through the UI inside the test. The password ends up in the trace and the report.
export default defineConfig({
  testDir: 'leaky',
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: 'http://localhost:4321',
    // 'on' so a passing run also leaves a trace to inspect. CI setups usually use 'retain-on-failure'.
    trace: 'on',
  },
  webServer: { command: 'node server.js', url: 'http://localhost:4321/login', reuseExistingServer: true },
});

import { defineConfig, devices } from '@playwright/test';

const server = (port: number, env: Record<string, string> = {}) => ({
  command: 'node ../app/server.mjs',
  url: `http://localhost:${port}/health`,
  env: { PORT: String(port), ...env },
  reuseExistingServer: false,
});

export default defineConfig({
  testDir: '.',
  outputDir: '../test-results/lab',
  fullyParallel: true,
  workers: 4,
  reporter: [['list']],
  projects: [{ name: 'chromium', use: devices['Desktop Chrome'] }],
  webServer: [
    server(3480), // configured correctly
    server(3481, { RP_ID: 'staging.example.test' }), // wrong RP ID for localhost
    server(3482, { USER_VERIFICATION: 'preferred' }), // does not check verification
  ],
});

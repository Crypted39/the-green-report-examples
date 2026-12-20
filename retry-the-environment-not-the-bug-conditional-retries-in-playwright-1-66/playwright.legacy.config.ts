import { defineConfig } from '@playwright/test';
import config from './playwright.config';

// The same suite with the config most projects have today: every failure is
// retried twice, right away.
export default defineConfig({
  ...config,
  retries: 2,
  retryStrategy: 'immediate',
});

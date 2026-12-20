// Project "serial": retries: [{ count: 2, condition: /\[env\]/ }]
import { test } from '@playwright/test';
import { envFailure, productFailure } from './helpers';

test.describe.serial('serial group, env failure', () => {
  test('serial env: step 1 passes', () => {});
  test('serial env: step 2 fails once', ({}, testInfo) => {
    if (testInfo.retry === 0) envFailure();
  });
  test('serial env: step 3 passes', () => {});
});

test.describe.serial('serial group, product failure', () => {
  test('serial product: step 1 passes', () => {});
  test('serial product: step 2 fails', () => {
    productFailure();
  });
  test('serial product: step 3 never runs', () => {});
});

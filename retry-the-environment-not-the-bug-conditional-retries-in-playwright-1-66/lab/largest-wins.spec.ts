// Project "largest-wins": retries: [{ count: 1 }, { count: 3, condition: /\[env\]/ }]
import { test } from '@playwright/test';
import { envFailure, productFailure } from './helpers';

test('product failure gets the baseline', () => {
  productFailure();
});

test('env failure gets the larger count', () => {
  envFailure();
});

test('env then product drops to the baseline', ({}, testInfo) => {
  if (testInfo.retry === 0) envFailure();
  productFailure();
});

test('product then env raises the count', ({}, testInfo) => {
  if (testInfo.retry === 0) productFailure();
  envFailure();
});

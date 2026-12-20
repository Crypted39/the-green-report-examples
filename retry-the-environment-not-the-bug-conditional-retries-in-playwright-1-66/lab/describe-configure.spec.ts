// Project "describe-configure": retries: 0 at project level.
import { test } from '@playwright/test';
import { envFailure, productFailure } from './helpers';

test.describe('rules set with describe.configure', () => {
  // The 1.66.1 types declare `retries?: number` here, so TypeScript
  // rejects the list. The runtime accepts it; see the README.
  // @ts-expect-error retries rules in describe.configure are not typed yet
  test.describe.configure({ retries: [{ count: 2, condition: /\[env\]/ }] });

  test('env failure in the group', () => {
    envFailure();
  });

  test('product failure in the group', () => {
    productFailure();
  });
});

test('env failure outside the group', () => {
  envFailure();
});

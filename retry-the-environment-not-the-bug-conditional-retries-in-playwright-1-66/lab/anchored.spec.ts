// Project "anchored": retries: [{ count: 2, condition: /^\[env\]/ }]
// Project "by-name":  retries: [{ count: 2, condition: /^EnvError: / }]
import { test } from '@playwright/test';
import { envFailure } from './helpers';

test('EnvError against an anchored regex', () => {
  envFailure();
});

test('plain Error with the tag first', () => {
  throw new Error('[env] seed API returned 503');
});

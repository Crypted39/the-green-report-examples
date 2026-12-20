import { expect } from '@playwright/test';
export { EnvError } from '../tests/fixtures';
import { EnvError } from '../tests/fixtures';

/** A failure caused by the environment. Matched by /\[env\]/. */
export function envFailure(): never {
  throw new EnvError('seed API returned 503');
}

/** A failure caused by the product. Matches no retry rule. */
export function productFailure() {
  expect(4.99, 'shipping for a cart of 50').toBe(0);
}

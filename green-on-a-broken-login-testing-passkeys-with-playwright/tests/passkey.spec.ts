import type { Page } from '@playwright/test';
import { test, expect, RP_ID, type User } from './fixtures';

async function signInWithPassword(page: Page, user: User) {
  await page.goto('/');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in with password' }).click();
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
}

const passkeyButton = (page: Page) => page.getByRole('button', { name: 'Sign in with a passkey' });

test('user adds a passkey and signs in with it', async ({ page, context, user }) => {
  await signInWithPassword(page, user);
  await page.getByRole('button', { name: 'Add a passkey' }).click();
  await expect(page.getByRole('list', { name: 'Passkeys' }).getByRole('listitem')).toHaveCount(1);
  expect(await context.credentials.get({ rpId: RP_ID })).toHaveLength(1);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await passkeyButton(page).click();
  await expect(page.getByText(`Signed in as ${user.email}`)).toBeVisible();
});

test('user signs in with an existing passkey', async ({ page, passkeyUser }) => {
  await page.goto('/');
  await passkeyButton(page).click();
  await expect(page.getByText(`Signed in as ${passkeyUser.email}`)).toBeVisible();
});

test('the same device cannot be added twice', async ({ page, passkeyUser }) => {
  await signInWithPassword(page, passkeyUser);
  await page.getByRole('button', { name: 'Add a passkey' }).click();
  await expect(page.getByRole('alert')).toHaveText('This device already has a passkey for your account.');
});

test('password still works when the passkey prompt fails', async ({ page, user }) => {
  await page.goto('/');
  await passkeyButton(page).click(); // no passkey on this device
  await expect(page.getByRole('alert')).toContainText('use your password');

  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in with password' }).click();
  await expect(page.getByText(`Signed in as ${user.email}`)).toBeVisible();
});

test('a passkey removed from the account is refused', async ({ page, context, passkeyUser }) => {
  await signInWithPassword(page, passkeyUser);
  await page.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByRole('list', { name: 'Passkeys' }).getByRole('listitem')).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign out' }).click();

  // The server forgot the passkey, the device did not.
  expect(await context.credentials.get({ id: passkeyUser.passkey.id })).toHaveLength(1);
  await passkeyButton(page).click();
  await expect(page.getByRole('alert')).toHaveText('This passkey is no longer valid');
  await expect(passkeyButton(page)).toBeVisible();
});

test('a copied passkey with an old counter is refused', async ({ page, context, passkeyUser }) => {
  await page.goto('/');
  await passkeyButton(page).click();
  await expect(page.getByText(`Signed in as ${passkeyUser.email}`)).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();

  // Put the original back: same key, counter at 0 again.
  await context.credentials.create(RP_ID, passkeyUser.passkey);
  await passkeyButton(page).click();
  await expect(page.getByRole('alert')).toHaveText('Passkey rejected');
});

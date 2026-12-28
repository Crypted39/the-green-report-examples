import { test as base, expect, createUser, addCdpAuthenticator } from './fixtures';

const test = base.extend<{ device: { setUserVerified(value: boolean): Promise<unknown> } }>({
  device: async ({ context, page }, use) => {
    const client = await context.newCDPSession(page);
    const authenticatorId = await addCdpAuthenticator(client);
    await use({
      setUserVerified: (isUserVerified) =>
        client.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified }),
    });
  },
});

test('a failed fingerprint check does not sign the user in', async ({ page, request, device }) => {
  const user = await createUser(request);
  await page.goto('/');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in with password' }).click();
  await page.getByRole('button', { name: 'Add a passkey' }).click();
  await expect(page.getByRole('list', { name: 'Passkeys' }).getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: 'Sign out' }).click();

  await device.setUserVerified(false);
  await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
  await expect(page.getByRole('alert')).toContainText('did not finish');

  await device.setUserVerified(true);
  await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
  await expect(page.getByText(`Signed in as ${user.email}`)).toBeVisible();
});

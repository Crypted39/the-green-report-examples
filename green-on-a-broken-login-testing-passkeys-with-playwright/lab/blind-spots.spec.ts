// What a green passkey test does not prove. Every test here passes and
// documents behavior of Playwright 1.66.1.
import type { Page } from '@playwright/test';
import { test, expect, addCdpAuthenticator, createUser, RP_ID, type User } from '../tests/fixtures';
import { signIn, USER_PRESENT } from '../tests/sign';

const CORRECT = 'http://localhost:3480';
const WRONG_RP_ID = 'http://localhost:3481';
const NO_VERIFICATION = 'http://localhost:3482';

const signedIn = (page: Page) => page.getByRole('heading', { name: 'Your account' });
const passkeys = (page: Page) => page.getByRole('list', { name: 'Passkeys' }).getByRole('listitem');

async function addPasskey(page: Page, user: User) {
  await page.goto('/');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in with password' }).click();
  await page.getByRole('button', { name: 'Add a passkey' }).click();
}

test.describe('wrong RP ID', () => {
  test.use({ baseURL: WRONG_RP_ID });

  test('context.credentials: works, a false green', async ({ page, user }) => {
    await addPasskey(page, user);
    await expect(passkeys(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
    await expect(signedIn(page)).toBeVisible();
  });

  test('CDP: the browser refuses', async ({ page, context, request }) => {
    await addCdpAuthenticator(await context.newCDPSession(page));
    await addPasskey(page, await createUser(request));
    await expect(page.getByRole('alert')).toContainText('relying party ID is not a registrable domain suffix');
    await expect(passkeys(page)).toHaveCount(0);
  });
});

test.describe('server that does not check user verification', () => {
  test.use({ baseURL: NO_VERIFICATION });

  test('a hand-signed unverified response is accepted', async ({ request, passkeyUser, baseURL }) => {
    const { challenge } = await (await request.post('/api/login/passkey/options')).json();
    const data = signIn(passkeyUser.passkey, { challenge, origin: baseURL!, flags: USER_PRESENT });
    expect((await request.post('/api/login/passkey', { data })).status()).toBe(200);
  });

  test('CDP: the browser still blocks it, so a UI test sees nothing wrong', async ({ page, context, request }) => {
    const client = await context.newCDPSession(page);
    const authenticatorId = await addCdpAuthenticator(client);
    await addPasskey(page, await createUser(request));
    await expect(passkeys(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await client.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
    await expect(page.getByRole('alert')).toContainText('did not finish');
  });
});

test.describe('correct server', () => {
  test.use({ baseURL: CORRECT });

  test('a passkey in a saved storage state works once', async ({ browser, page, context, passkeyUser }) => {
    await page.goto('/');
    const storageState = await context.storageState({ credentials: true });
    const results = [];
    for (let run = 0; run < 2; run++) {
      const reused = await browser.newContext({ storageState, baseURL: CORRECT });
      const tab = await reused.newPage();
      await tab.goto('/');
      const response = tab.waitForResponse('**/api/login/passkey');
      await tab.getByRole('button', { name: 'Sign in with a passkey' }).click();
      results.push(await (await response).json());
      await reused.close();
    }
    expect(results[0]).toEqual({ email: passkeyUser.email });
    expect(results[1].reason).toContain('counter');
    console.log(results[1].reason);
  });

  test('context.credentials: autofill signs in without a choice', async ({ page, passkeyUser }) => {
    await page.goto('/?autofill');
    await expect(page.getByText(`Signed in as ${passkeyUser.email}`)).toBeVisible();
  });

  test('CDP: autofill signs in without a choice', async ({ page, context, request }) => {
    await addCdpAuthenticator(await context.newCDPSession(page));
    await addPasskey(page, await createUser(request));
    await expect(passkeys(page)).toHaveCount(1);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.goto('/?autofill');
    await expect(signedIn(page)).toBeVisible();
  });

  test('a passkey without install() is invisible to the page', async ({ page, context, request }) => {
    await createUser(request, await context.credentials.create(RP_ID));
    await page.goto('/');
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
    await expect(page.getByRole('alert')).not.toBeEmpty();
    await expect(signedIn(page)).toBeHidden();
    console.log(await page.getByRole('alert').textContent());
  });
});

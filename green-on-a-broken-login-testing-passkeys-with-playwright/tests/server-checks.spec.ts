import type { APIRequestContext } from '@playwright/test';
import { test, expect } from './fixtures';
import { signIn, USER_PRESENT } from './sign';

async function getChallenge(request: APIRequestContext): Promise<string> {
  const res = await request.post('/api/login/passkey/options');
  return (await res.json()).challenge;
}

test('a correctly signed response is accepted', async ({ request, passkeyUser, baseURL }) => {
  const data = signIn(passkeyUser.passkey, { challenge: await getChallenge(request), origin: baseURL! });
  const res = await request.post('/api/login/passkey', { data });
  expect(await res.json()).toEqual({ email: passkeyUser.email });
});

test('an unverified user is refused', async ({ request, passkeyUser, baseURL }) => {
  const data = signIn(passkeyUser.passkey, {
    challenge: await getChallenge(request),
    origin: baseURL!,
    flags: USER_PRESENT, // touched the device, but no fingerprint or PIN
  });
  const res = await request.post('/api/login/passkey', { data });
  expect(res.status()).toBe(401);
  expect((await res.json()).reason).toContain('User verification required');
});

test('a response signed for another site is refused', async ({ request, passkeyUser }) => {
  const data = signIn(passkeyUser.passkey, {
    challenge: await getChallenge(request),
    origin: 'https://localhost.evil.example',
  });
  const res = await request.post('/api/login/passkey', { data });
  expect(res.status()).toBe(401);
  expect((await res.json()).reason).toContain('origin');
});

test('a challenge works only once', async ({ request, passkeyUser, baseURL }) => {
  const challenge = await getChallenge(request);
  const first = signIn(passkeyUser.passkey, { challenge, origin: baseURL! });
  expect((await request.post('/api/login/passkey', { data: first })).status()).toBe(200);

  // A higher counter, so that only the reused challenge can be the reason.
  const second = signIn({ ...passkeyUser.passkey, signCount: 1 }, { challenge, origin: baseURL! });
  const res = await request.post('/api/login/passkey', { data: second });
  expect(res.status()).toBe(401);
  expect((await res.json()).reason).toContain('challenge');
});

import { test as base, expect, type APIRequestContext, type BrowserContext, type CDPSession } from '@playwright/test';

export { expect };
export const RP_ID = 'localhost';

export type User = { email: string; password: string };
export type Passkey = Awaited<ReturnType<BrowserContext['credentials']['create']>>;

// Playwright returns the public key as SPKI. WebAuthn servers store it in COSE
// format. For a P-256 key, both end up holding the same x and y values.
function toCose(spki: string) {
  const point = Buffer.from(spki, 'base64url').subarray(-64);
  return Buffer.concat([
    Buffer.from('a5010203262001215820', 'hex'), // EC2 key, ES256, P-256, x follows
    point.subarray(0, 32),
    Buffer.from('225820', 'hex'), // y follows
    point.subarray(32),
  ]).toString('base64url');
}

export async function createUser(request: APIRequestContext, passkey?: Passkey): Promise<User> {
  const res = await request.post('/api/test/users', {
    data: {
      passkey: passkey && {
        id: passkey.id,
        userHandle: passkey.userHandle,
        publicKey: toCose(passkey.publicKey),
      },
    },
  });
  expect(res.status()).toBe(201);
  return res.json();
}

// Chromium's own virtual authenticator, controlled over CDP.
export async function addCdpAuthenticator(client: CDPSession, options = {}) {
  await client.send('WebAuthn.enable');
  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
      ...options,
    },
  });
  return authenticatorId;
}

export const test = base.extend<{ user: User; passkeyUser: User & { passkey: Passkey } }>({
  // A user with a password and no passkey, on a device that can create one.
  user: async ({ context, request }, use) => {
    await context.credentials.install();
    await use(await createUser(request));
  },

  // A user whose passkey is already on the device and on the server.
  passkeyUser: async ({ context, request }, use) => {
    const passkey = await context.credentials.create(RP_ID);
    await context.credentials.install();
    await use({ ...(await createUser(request, passkey)), passkey });
  },
});

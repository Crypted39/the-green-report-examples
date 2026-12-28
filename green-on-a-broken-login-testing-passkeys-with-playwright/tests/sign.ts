import { createHash, createPrivateKey, sign } from 'node:crypto';
import { RP_ID, type Passkey } from './fixtures';

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest();

export const USER_PRESENT = 0x01;
export const USER_VERIFIED = 0x04;

// Does the authenticator's job by hand, so a test can get the details wrong.
export function signIn(
  passkey: Passkey,
  { challenge, origin, flags = USER_PRESENT | USER_VERIFIED }: { challenge: string; origin: string; flags?: number },
) {
  const clientDataJSON = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge, origin }));
  const counter = Buffer.alloc(4);
  counter.writeUInt32BE(passkey.signCount + 1);
  const authenticatorData = Buffer.concat([sha256(RP_ID), Buffer.from([flags]), counter]);

  const key = createPrivateKey({ key: Buffer.from(passkey.privateKey, 'base64url'), format: 'der', type: 'pkcs8' });
  const signature = sign('sha256', Buffer.concat([authenticatorData, sha256(clientDataJSON)]), key);

  return {
    id: passkey.id,
    rawId: passkey.id,
    type: 'public-key',
    clientExtensionResults: {},
    response: {
      clientDataJSON: clientDataJSON.toString('base64url'),
      authenticatorData: authenticatorData.toString('base64url'),
      signature: signature.toString('base64url'),
      userHandle: passkey.userHandle,
    },
  };
}

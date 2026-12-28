// A small app with password and passkey sign-in. State is in memory.
// Two settings can be misconfigured on purpose through environment variables:
//   RP_ID=...             the relying party id sent to the browser
//   USER_VERIFICATION=... 'required' (default) or 'preferred'. With 'preferred'
//                         the server also accepts unverified sign-ins.
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';

const PORT = Number(process.env.PORT ?? 3470);
const RP_ID = process.env.RP_ID ?? 'localhost';
const ORIGIN = `http://localhost:${PORT}`;
const USER_VERIFICATION = process.env.USER_VERIFICATION ?? 'required';
const requireUserVerification = USER_VERIFICATION === 'required';

const users = new Map(); // email -> { email, password, webauthnUserId }
const passkeys = new Map(); // credential id -> { id, email, publicKey, counter }
const sessions = new Map(); // session id -> { email?, challenge? }

const app = express();
app.use(express.json());

app.use((req, res, next) => {
  let sid = /(?:^|; )sid=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
  if (!sid || !sessions.has(sid)) {
    sid = randomUUID();
    sessions.set(sid, {});
    res.cookie('sid', sid, { httpOnly: true, sameSite: 'lax' });
  }
  req.session = sessions.get(sid);
  next();
});

const signedIn = (req, res, next) =>
  req.session.email ? next() : res.status(401).json({ error: 'Not signed in' });

// A challenge is valid for one attempt only.
function takeChallenge(session) {
  const { challenge } = session;
  delete session.challenge;
  return challenge ?? '';
}

// --- Passwords ---------------------------------------------------------------

app.post('/api/login/password', (req, res) => {
  const user = users.get(req.body.email);
  if (!user || user.password !== req.body.password) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  req.session.email = user.email;
  res.json({ email: user.email });
});

app.post('/api/logout', (req, res) => {
  delete req.session.email;
  res.json({});
});

// --- Adding a passkey --------------------------------------------------------

app.post('/api/passkeys/options', signedIn, async (req, res) => {
  const user = users.get(req.session.email);
  const options = await generateRegistrationOptions({
    rpName: 'Passkey demo',
    rpID: RP_ID,
    userName: user.email,
    userID: new Uint8Array(Buffer.from(user.webauthnUserId, 'base64url')),
    excludeCredentials: [...passkeys.values()]
      .filter((p) => p.email === user.email)
      .map((p) => ({ id: p.id })),
    authenticatorSelection: { residentKey: 'required', userVerification: USER_VERIFICATION },
  });
  req.session.challenge = options.challenge;
  res.json(options);
});

app.post('/api/passkeys', signedIn, async (req, res) => {
  try {
    const { verified, registrationInfo } = await verifyRegistrationResponse({
      response: req.body,
      expectedChallenge: takeChallenge(req.session),
      expectedOrigin: ORIGIN,
      expectedRPID: RP_ID,
      requireUserVerification,
    });
    if (!verified) return res.status(400).json({ error: 'Passkey rejected' });
    const { id, publicKey, counter } = registrationInfo.credential;
    passkeys.set(id, { id, email: req.session.email, publicKey, counter });
    res.status(201).json({ id });
  } catch (error) {
    res.status(400).json({ error: 'Passkey rejected', reason: error.message });
  }
});

app.get('/api/passkeys', signedIn, (req, res) => {
  res.json([...passkeys.values()].filter((p) => p.email === req.session.email).map(({ id }) => ({ id })));
});

app.delete('/api/passkeys/:id', signedIn, (req, res) => {
  if (passkeys.get(req.params.id)?.email === req.session.email) passkeys.delete(req.params.id);
  res.json({});
});

// --- Signing in with a passkey -----------------------------------------------

app.post('/api/login/passkey/options', async (req, res) => {
  const options = await generateAuthenticationOptions({ rpID: RP_ID, userVerification: USER_VERIFICATION });
  req.session.challenge = options.challenge;
  res.json(options);
});

app.post('/api/login/passkey', async (req, res) => {
  const expectedChallenge = takeChallenge(req.session);
  const passkey = passkeys.get(req.body.id);
  if (!passkey) return res.status(401).json({ error: 'This passkey is no longer valid' });
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response: req.body,
      expectedChallenge,
      expectedOrigin: ORIGIN,
      expectedRPID: RP_ID,
      credential: passkey,
      requireUserVerification,
    });
    if (!verified) return res.status(401).json({ error: 'Passkey rejected' });
    passkey.counter = authenticationInfo.newCounter;
    req.session.email = passkey.email;
    res.json({ email: passkey.email });
  } catch (error) {
    res.status(401).json({ error: 'Passkey rejected', reason: error.message });
  }
});

// --- Test data (never ship this route) ---------------------------------------

app.post('/api/test/users', (req, res) => {
  const { passkey } = req.body;
  const user = {
    email: `user-${randomUUID()}@example.com`,
    password: randomUUID(),
    webauthnUserId: passkey?.userHandle ?? randomBytes(16).toString('base64url'),
  };
  users.set(user.email, user);
  if (passkey) {
    passkeys.set(passkey.id, {
      id: passkey.id,
      email: user.email,
      publicKey: new Uint8Array(Buffer.from(passkey.publicKey, 'base64url')),
      counter: 0,
    });
  }
  res.status(201).json({ email: user.email, password: user.password });
});

app.get('/health', (_req, res) => res.send('ok'));
app.use(express.static(fileURLToPath(new URL('./public', import.meta.url))));

app.listen(PORT, () => console.log(`${ORIGIN} (rpId=${RP_ID}, userVerification=${USER_VERIFICATION})`));

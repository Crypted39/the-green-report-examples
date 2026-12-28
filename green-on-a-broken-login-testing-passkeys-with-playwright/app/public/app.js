const $ = (id) => document.getElementById(id);
const say = (text) => ($('message').textContent = text);

// The server sends binary fields as base64url. Browsers have
// PublicKeyCredential.parseRequestOptionsFromJSON() for this, but not all of
// them do yet, so decode the fields by hand.
const decode = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const decodeIds = (list = []) => list.map((item) => ({ ...item, id: decode(item.id) }));

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

function showLogin() {
  $('account').hidden = true;
  $('login').hidden = false;
}

async function showAccount(email) {
  $('email').textContent = email;
  $('login').hidden = true;
  $('account').hidden = false;
  await listPasskeys();
}

async function listPasskeys() {
  const items = (await api('GET', '/api/passkeys')).map(({ id }) => {
    const li = document.createElement('li');
    const remove = document.createElement('button');
    remove.textContent = 'Remove';
    remove.onclick = async () => {
      await api('DELETE', `/api/passkeys/${id}`);
      await listPasskeys();
    };
    li.append(`${id.slice(0, 8)}… `, remove);
    return li;
  });
  $('passkeys').replaceChildren(...items);
}

async function getPasskey(extra) {
  const options = await api('POST', '/api/login/passkey/options');
  const publicKey = {
    ...options,
    challenge: decode(options.challenge),
    allowCredentials: decodeIds(options.allowCredentials),
  };
  const credential = await navigator.credentials.get({ publicKey, ...extra });
  const { email } = await api('POST', '/api/login/passkey', credential.toJSON());
  await showAccount(email);
}

$('passkey-login').onclick = async () => {
  say('');
  try {
    await getPasskey();
  } catch (error) {
    // The browser reports a cancelled prompt, a failed fingerprint and a
    // missing passkey with the same error, so that sites can't tell them apart.
    if (error.name === 'NotAllowedError') say('Passkey sign-in did not finish. Try again or use your password.');
    else say(error.message);
  }
};

$('add-passkey').onclick = async () => {
  say('');
  try {
    const options = await api('POST', '/api/passkeys/options');
    const publicKey = {
      ...options,
      challenge: decode(options.challenge),
      user: { ...options.user, id: decode(options.user.id) },
      excludeCredentials: decodeIds(options.excludeCredentials),
    };
    const credential = await navigator.credentials.create({ publicKey });
    await api('POST', '/api/passkeys', credential.toJSON());
    await listPasskeys();
  } catch (error) {
    if (error.name === 'InvalidStateError') say('This device already has a passkey for your account.');
    else if (error.name === 'NotAllowedError') say('No passkey was added.');
    else say(error.message);
  }
};

$('password-login').onsubmit = async (event) => {
  event.preventDefault();
  say('');
  try {
    const { email } = await api('POST', '/api/login/password', Object.fromEntries(new FormData(event.target)));
    await showAccount(email);
  } catch (error) {
    say(error.message);
  }
};

$('logout').onclick = async () => {
  await api('POST', '/api/logout');
  showLogin();
};

showLogin();

// /?autofill offers passkeys in the email field's autofill (conditional mediation).
if (new URLSearchParams(location.search).has('autofill')) {
  getPasskey({ mediation: 'conditional' }).catch((error) => say(`Autofill: ${error.name}`));
}

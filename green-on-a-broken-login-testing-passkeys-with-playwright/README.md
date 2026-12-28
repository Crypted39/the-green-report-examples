# Testing passkeys with Playwright

A small app with password and passkey sign-in, tested in Chromium, Firefox and
WebKit with Playwright's virtual authenticator (`context.credentials`). A lab
next to it shows what a green passkey test does not prove.

## Setup

```bash
npm install
npx playwright install chromium firefox webkit
```

## Run

```bash
npm test            # the suite, 31 tests in three browsers
npm run lab         # blind spots of the virtual authenticators, 8 tests
npm run typecheck
npm run app         # the app on http://localhost:3470
```

## Three layers

| Layer | File | Tests |
|-------|------|-------|
| `context.credentials` | `tests/passkey.spec.ts` | The user flows, in every browser |
| CDP `WebAuthn` domain | `tests/verification.cdp.spec.ts` | Failed fingerprint check, Chromium only |
| Hand-signed responses | `tests/server-checks.spec.ts` | What the server must refuse |

## What the lab found (Playwright 1.66.1)

- `context.credentials` does not compare the RP ID with the page's origin. A wrong RP ID passes. Chromium's CDP authenticator refuses it.
- `context.credentials` always reports the user as verified.
- A passkey restored from a storage state is refused on its second use if the server checks the signature counter.
- If the server stops requiring user verification, Chromium still blocks unverified users, so only a hand-signed request notices.
- With `mediation: 'conditional'` (autofill), both authenticators sign in at once, without a user choice.
- Without `install()`, seeded passkeys are invisible to the page. The headless shell fails at once. Full Chromium (`channel: 'chromium'`) opens the real Windows passkey prompt, even headless, and waits for someone to close it. The lab leaves that case out on purpose.

## Files

| File | Role |
|------|------|
| `app/server.mjs` | Express app using `@simplewebauthn/server`. `RP_ID` and `USER_VERIFICATION` can be misconfigured on purpose |
| `app/public/` | The sign-in and account page |
| `tests/fixtures.ts` | `user` and `passkeyUser` fixtures, CDP authenticator helper |
| `tests/sign.ts` | Signs a WebAuthn response by hand |
| `lab/blind-spots.spec.ts` | One test per finding above |

`POST /api/test/users` creates users without any checks. Never ship a route like it.

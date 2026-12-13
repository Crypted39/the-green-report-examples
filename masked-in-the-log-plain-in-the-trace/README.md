# Secrets in Playwright traces

Companion code for the blog post. A small login app, a Playwright test that leaks the password
into its trace and HTML report, a fixed version that keeps it out, and a scanner that fails CI
when a secret is found in the test artifacts.

## Setup

```bash
npm install
npx playwright install chromium
```

The tests read the test account from environment variables. The account is fake and only exists
in `server.js`.

```bash
# bash
export TEST_USER=qa.bot@example.com TEST_PASSWORD='Tr4ce#Leak@2026'
```

```powershell
# PowerShell
$env:TEST_USER = 'qa.bot@example.com'; $env:TEST_PASSWORD = 'Tr4ce#Leak@2026'
```

Tested with Node.js 26.13.0, `@playwright/test` 1.66.0 and `adm-zip` 0.6.1 on Windows 11.

## Run

Start the app in its own terminal, so it keeps running after the tests (needed for `replay`):

```bash
npm run app
```

Then, in a second terminal with the variables set:

| Command | What it does | Result |
|---|---|---|
| `npm run test:leaky` | Logs in through the UI inside the test, with tracing on | passes |
| `npm run scan` | Searches `test-results` and `playwright-report` for the password | fails: 9 findings |
| `npm run replay` | Sends the cookie and token taken from the trace to the app | `200` and `200` |
| `npm run test:fixed` | Logs in in `globalSetup`, logs out in `globalTeardown` | passes |
| `npm run scan` | Same scan on the new output | passes |
| `npm run replay` | Same replay on the new trace | `302` (session ended) and `200` (token still valid) |

Each test run replaces `test-results` and `playwright-report`, so run `scan` and `replay` after
the test you want to check. Neither prints secret values, only where they were found and the
status codes.

The access token still works after logout because the app checks tokens without a server-side
session. Real JWTs behave the same until they expire, which is why the post recommends short
token lifetimes for test accounts.

## Files

| File | Role |
|---|---|
| `server.js` | Demo app: login form, session cookie, access token, orders API |
| `leaky.config.ts`, `leaky/orders.spec.ts` | The usual login test, which leaks |
| `fixed.config.ts`, `fixed/` | Login in `global-setup.ts`, logout in `global-teardown.ts`, test starts logged in |
| `scan-artifacts.mjs` | Unpacks traces, report zips and the report's embedded data, and searches for secret values |
| `replay-from-trace.mjs` | Replays the cookie and `Authorization` header found in the trace |
| `workflow-example.yml` | GitHub Actions steps: test, scan, upload only if the scan passed |

## Scanner settings

- `SECRET_VARS`: comma-separated names of the environment variables to look for (default
  `TEST_PASSWORD`). The scan fails if any of them is not set, because a scan with nothing to look
  for always passes.
- Each value is searched as typed, URL-encoded, form-encoded and JSON-escaped.
- A few patterns for long-lived keys (GitHub tokens, AWS access keys, private keys) are checked too.
- Session cookies and access tokens are not flagged: every logged-in trace contains them.
- Not covered: a password inside a Basic auth header (base64 together with the username), and
  very short values, which would match by chance.

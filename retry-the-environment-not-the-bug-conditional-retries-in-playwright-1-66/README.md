# Retry the environment, not the bug

Companion code for the blog post. Playwright 1.66 conditional retries, used
so that only failures caused by the test environment are retried. A failure caused by the product fails on the
first attempt, so "flaky" in the report means "the environment hiccuped".

The suite runs against a tiny shop backend with fault injection, so every
scenario is deterministic. A lab next to it checks the edge cases of the
retry rules, and `npm run verify` reruns everything and checks the attempt
counts.

## Setup

Requires Node 20.11 or later.

```bash
npm install
npx playwright install chromium
```

## Run

```bash
npm test               # the pattern: retry rules + 'deferred'
npm run test:legacy    # the same suite with retries: 2
npm run lab            # edge cases of the retry rules (most fail on purpose)
npm run lab:immediate  # one backend restart, three retry strategies
npm run lab:deferred
npm run lab:isolated
npm run typecheck
npm run verify         # runs all of the above and checks the results (about 2 minutes)
```

## The pattern

```ts
// tests/fixtures.ts
export class EnvError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(`[env] ${message}`, options);
    this.name = 'EnvError';
  }
}

// in the seedCart fixture
if (res.status() >= 500) throw new EnvError(`seed API returned ${res.status()}`);
expect(res.status(), 'seed API rejected the request').toBe(201);
```

```ts
// playwright.config.ts
retries: [{ count: 2, condition: /\[env\]|ECONNRESET|socket hang up/ }],
retryStrategy: 'deferred',
```

There is no entry without a condition, so a failure that matches nothing gets
no retries.

## Demo results

| Test | What happens | `retries: 2` | Rules + `deferred` |
|------|--------------|--------------|--------------------|
| cart lists the seeded items | seed API answers 503 once | flaky (2 attempts) | flaky (2 attempts) |
| discount shows on the first view | product bug, only on the first view | **flaky**: the bug is hidden | **failed** (1 attempt) |
| shipping is free from 50 | product bug, every time | failed (3 attempts) | failed (1 attempt) |
| cart can be seeded while the backend restarts | backend down for 3 s | failed: retried while still down | flaky: retried after the rest of the suite |

One run on Windows took 33.8 s with `retries: 2` and 20.6 s with the rules.
Most of the difference is the 5 s assertion timeout that `retries: 2` waits
through again on every product-bug retry.

## What the lab found (Playwright 1.66.1)

Each row is a test in `lab/` and is checked by `npm run verify`.

**The basics**

- A failure that matches no entry gets 0 retries.
- The rule applies wherever the error is thrown: test body, fixture, `beforeAll`.
- `testInfo.retry` still counts attempts, and a test that passes on a retry is reported as flaky.
- With `[{ count: 1 }, { count: 3, condition }]`, the largest matching count wins.

**The latest failure decides, in both directions**

- Env error, then a product failure on the retry: it stops, even though 2 retries were allowed.
- Product failure first: with no baseline entry there is no retry, so a later env error never happens.
- With a baseline `{ count: 1 }`: product failure, then env errors on the retries. The count *rises* to 3, for 4 attempts in all.

**What the regex is matched against**

- Playwright prefixes the error name: the message is `EnvError: [env] ...` or `Error: [env] ...`. `/^\[env\]/` never matches. Match the tag anywhere, or anchor on the class name: `/^EnvError: /`.
- It is the whole message, not just the first line. For an assertion that includes `Expected`, `Received`, `Timeout: 500ms` and the call log. So `/timeout|timed out/i` matches every failed locator assertion, product bugs included. Avoid matching on numbers or common words.
- A tag in a custom `expect` message works: `expect(status, '[env] seed API').toBeLessThan(500)`.
- `error.cause` is not matched. `new Error('setup failed', { cause: new EnvError(...) })` is not retried.
- A thrown string (`throw '[env] ...'`) is not matched; only `Error` objects have a message.
- If any error of the attempt matches, the attempt is retried. A soft assertion failure in the same attempt as an env error gets a retry. If the next attempt has only the soft failure, it stops there.

**Timeouts**

- `Test timeout of 30000ms exceeded.` carries no tag, so it is not retried. A dependency that hangs ends this way unless the call has its own, shorter timeout and the error is wrapped in `EnvError`. The `seedCart` fixture does this.

**Where the rules can be set**

- `testConfig.retries` and `testProject.retries` take the list, and both are typed.
- `test.describe.configure({ retries: [...] })` works at runtime, but the 1.66.1 types still declare `retries?: number`. TypeScript rejects it; `lab/describe-configure.spec.ts` uses `@ts-expect-error`.
- `--retries=N` on the command line replaces the rules with a plain number: every failure is retried again. Check CI scripts for this flag.
- In `test.describe.serial()` the whole group is retried when the failing test's error matches, and not retried when it does not.

**Retry strategy** (one worker, backend down for 3 s, 8 other tests of 0.5 s)

| Strategy | Retries ran at | Result |
|----------|----------------|--------|
| `immediate` | 0.5 s, 1.0 s | failed: still down |
| `deferred` | 4.7 s | flaky: passed |
| `isolated` | 4.7 s | flaky: passed |

`deferred` delays a retry by the rest of the suite, not by a fixed time: if
the remaining tests take less time than the outage, the retry still fails.
With one worker `deferred` and `isolated` behave the same. With more workers,
the docs say `deferred` runs retries in parallel and `isolated` runs them one
at a time after everything else (not checked here).

## Files

| File | Role |
|------|------|
| `app/server.mjs` | Shop backend with fault injection and two product bugs |
| `tests/fixtures.ts` | `EnvError` and the `seedCart` fixture that tags environment failures |
| `tests/cart.spec.ts` | The four demo scenarios |
| `tests/catalog.spec.ts` | Passing tests on a slow page: the rest of the suite |
| `playwright.config.ts` | Retry rules + `deferred` |
| `playwright.legacy.config.ts` | The same suite with `retries: 2` |
| `lab/lab.config.ts` | One project per retry rule under test |
| `lab/*.spec.ts` | Edge cases, grouped by project |
| `lab/strategy/` | The same backend restart under each retry strategy |
| `scripts/verify.mjs` | Runs every scenario and checks the attempt counts |

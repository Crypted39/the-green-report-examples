// Runs every scenario and checks how many attempts each test got and how it
// ended. Exits with 1 if any result differs from what the README documents,
// e.g. after a Playwright upgrade changes the behavior.
//
//   node scripts/verify.mjs          all scenarios (about 2 minutes)
//   node scripts/verify.mjs lab      only the scenarios whose name starts with "lab"
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const cli = path.join(path.dirname(createRequire(import.meta.url).resolve('@playwright/test/package.json')), 'cli.js');
const outDir = path.join(root, 'results');
mkdirSync(outDir, { recursive: true });

// [project, title, attempts, outcome]. Outcome is Playwright's:
// expected = passed, unexpected = failed, flaky = passed on a retry.
const LAB = [
  ['env-only', 'product failure gets no retries', 1, 'unexpected'],
  ['env-only', 'env failure gets the rule count', 3, 'unexpected'],
  ['env-only', 'env failure then pass is flaky', 2, 'flaky'],
  ['env-only', 'testInfo.retry counts attempts', 3, 'flaky'],
  ['env-only', 'env then product: latest failure decides', 2, 'unexpected'],
  ['env-only', 'product then env: no second chance', 1, 'unexpected'],
  ['env-only', 'env error thrown in a fixture', 3, 'unexpected'],
  ['env-only', 'test under a failing beforeAll', 3, 'unexpected'],
  ['env-only', 'tag in a custom expect message', 3, 'unexpected'],
  ['env-only', 'tag only in error.cause', 1, 'unexpected'],
  ['env-only', 'thrown string, not an Error', 1, 'unexpected'],
  ['env-only', 'soft product failure plus env error', 2, 'unexpected'],
  ['env-only', 'test timeout is not tagged', 1, 'unexpected'],
  ['env-only', 'raw connection refused from request', 3, 'unexpected'],
  ['env-only', 'hanging request ends as a test timeout', 1, 'unexpected'],
  ['env-only', 'hanging request with its own timeout', 3, 'unexpected'],
  ['anchored', 'EnvError against an anchored regex', 1, 'unexpected'],
  ['anchored', 'plain Error with the tag first', 1, 'unexpected'],
  ['by-name', 'EnvError against an anchored regex', 3, 'unexpected'],
  ['by-name', 'plain Error with the tag first', 1, 'unexpected'],
  ['largest-wins', 'product failure gets the baseline', 2, 'unexpected'],
  ['largest-wins', 'env failure gets the larger count', 4, 'unexpected'],
  ['largest-wins', 'env then product drops to the baseline', 2, 'unexpected'],
  ['largest-wins', 'product then env raises the count', 4, 'unexpected'],
  ['describe-configure', 'env failure in the group', 3, 'unexpected'],
  ['describe-configure', 'product failure in the group', 1, 'unexpected'],
  ['describe-configure', 'env failure outside the group', 1, 'unexpected'],
  ['serial', 'serial env: step 1 passes', 2, 'expected'],
  ['serial', 'serial env: step 2 fails once', 2, 'flaky'],
  ['serial', 'serial env: step 3 passes', 2, 'expected'],
  ['serial', 'serial product: step 1 passes', 1, 'expected'],
  ['serial', 'serial product: step 2 fails', 1, 'unexpected'],
  ['serial', 'serial product: step 3 never runs', 1, 'skipped'],
  ['broad-regex', 'missing element matches a timeout rule', 3, 'unexpected'],
  ['broad-regex', 'wrong text matches a timeout rule', 3, 'unexpected'],
];

const RESTART = 'seed during a backend restart';
const DEMO_RESTART = 'cart can be seeded while the backend restarts';

const SCENARIOS = [
  { name: 'lab', args: ['-c', 'lab/lab.config.ts'], expect: LAB },
  {
    name: 'lab: --retries=1 on the command line',
    args: ['-c', 'lab/lab.config.ts', '--project=env-only', '--retries=1',
      '-g', 'product failure gets no retries|env failure gets the rule count'],
    expect: [
      ['env-only', 'product failure gets no retries', 2, 'unexpected'],
      ['env-only', 'env failure gets the rule count', 2, 'unexpected'],
    ],
  },
  ...['immediate', 'deferred', 'isolated'].map((strategy) => ({
    name: `lab: retryStrategy '${strategy}'`,
    args: ['-c', 'lab/strategy/strategy.config.ts'],
    env: { RETRY_STRATEGY: strategy },
    expect: [['', RESTART, ...(strategy === 'immediate' ? [3, 'unexpected'] : [2, 'flaky'])]],
  })),
  {
    name: 'demo: retry rules + deferred',
    args: [],
    expect: [
      ['', 'cart lists the seeded items', 2, 'flaky'],
      ['', 'discount shows on the first view', 1, 'unexpected'],
      ['', 'shipping is free from 50', 1, 'unexpected'],
      ['', DEMO_RESTART, 2, 'flaky'],
    ],
  },
  {
    name: 'demo: legacy retries: 2',
    args: ['-c', 'playwright.legacy.config.ts'],
    expect: [
      ['', 'cart lists the seeded items', 2, 'flaky'],
      ['', 'discount shows on the first view', 2, 'flaky'],
      ['', 'shipping is free from 50', 3, 'unexpected'],
      ['', DEMO_RESTART, 3, 'unexpected'],
    ],
  },
];

function collect(reportPath) {
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  const rows = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests) {
        rows.push({ project: t.projectName, title: spec.title, attempts: t.results.length, outcome: t.status });
      }
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  report.suites.forEach(walk);
  return rows;
}

const filter = process.argv[2];
let failures = 0;
for (const [index, scenario] of SCENARIOS.entries()) {
  if (filter && !scenario.name.startsWith(filter)) continue;
  const report = path.join(outDir, `scenario-${index}.json`);
  const run = spawnSync(process.execPath, [cli, 'test', ...scenario.args, '--reporter=json'], {
    cwd: root,
    env: { ...process.env, ...scenario.env, PLAYWRIGHT_JSON_OUTPUT_NAME: report },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  if (run.error) throw run.error;

  const rows = collect(report);
  console.log(`\n${scenario.name}`);
  for (const [project, title, attempts, outcome] of scenario.expect) {
    const row = rows.find((r) => r.title === title && (!project || r.project === project));
    const got = row ? `${row.attempts} ${row.outcome}` : 'not found';
    const ok = row?.attempts === attempts && row?.outcome === outcome;
    if (!ok) failures++;
    const label = project ? `[${project}] ${title}` : title;
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label.padEnd(58)} ${String(attempts)} ${outcome}${ok ? '' : `  (got ${got})`}`);
  }
}

console.log(failures ? `\n${failures} result(s) differ.` : '\nAll results match.');
process.exit(failures ? 1 : 0);

import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';

const SECRET_VARS = (process.env.SECRET_VARS ?? 'TEST_PASSWORD').split(',');
const PATTERNS = [
  ['GitHub token', /gh[pousr]_[A-Za-z0-9]{36}/],
  ['AWS access key', /AKIA[0-9A-Z]{16}/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

function variants(value) {
  return new Set([
    value,
    encodeURIComponent(value),
    new URLSearchParams({ v: value }).toString().slice(2),
    JSON.stringify(value).slice(1, -1),
  ]);
}

const missing = SECRET_VARS.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`Not set: ${missing.join(', ')}. A scan without them proves nothing.`);
  process.exit(1);
}

const needles = SECRET_VARS.flatMap((name) =>
  [...variants(process.env[name])].map((value) => [name, value]),
);

function* unpack(name, data) {
  yield [name, data];
  if (name.endsWith('.zip')) {
    for (const entry of new AdmZip(data).getEntries()) {
      yield* unpack(`${name}!${entry.entryName}`, entry.getData());
    }
  }
  if (name.endsWith('.html')) {
    const embedded = /data:application\/zip;base64,([A-Za-z0-9+/=]+)/g;
    for (const [, base64] of data.toString().matchAll(embedded)) {
      yield* unpack(`${name}!embedded.zip`, Buffer.from(base64, 'base64'));
    }
  }
}

function* files(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(full);
    else yield full;
  }
}

const findings = [];
for (const dir of process.argv.slice(2)) {
  for (const file of files(dir)) {
    for (const [name, data] of unpack(file, fs.readFileSync(file))) {
      const text = data.toString('latin1');
      for (const [secret, value] of needles) {
        if (text.includes(value)) findings.push(`${name}: value of ${secret}`);
      }
      for (const [label, pattern] of PATTERNS) {
        if (pattern.test(text)) findings.push(`${name}: ${label}`);
      }
    }
  }
}

if (findings.length) {
  console.error(`Secrets found in test artifacts:\n  ${[...new Set(findings)].join('\n  ')}`);
  process.exit(1);
}
console.log('No secrets found in test artifacts.');

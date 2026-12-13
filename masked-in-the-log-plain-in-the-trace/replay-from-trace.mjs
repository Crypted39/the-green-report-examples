// Takes the session cookie and the Authorization header out of the latest trace and sends
// them to the app. Prints status codes only, never the values. Needs `npm run app` running.
import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';

const BASE = 'http://localhost:4321';

const trace = fs.existsSync('test-results')
  ? fs.readdirSync('test-results', { withFileTypes: true })
      .filter((dir) => dir.isDirectory())
      .map((dir) => path.join('test-results', dir.name, 'trace.zip'))
      .find((file) => fs.existsSync(file))
  : undefined;
if (!trace) {
  console.error('No trace.zip in test-results. Run npm run test:leaky or npm run test:fixed first.');
  process.exit(1);
}

const network = new AdmZip(trace).getEntries()
  .filter((entry) => entry.entryName.endsWith('.network'))
  .map((entry) => entry.getData().toString())
  .join('\n');
const cookie = network.match(/"name":"Cookie","value":"([^"]+)"/i)?.[1];
const authorization = network.match(/"name":"Authorization","value":"([^"]+)"/i)?.[1];

async function replay(url, headers) {
  try {
    const response = await fetch(BASE + url, { headers, redirect: 'manual' });
    return response.status;
  } catch {
    console.error(`Cannot reach ${BASE}. Start the app with npm run app.`);
    process.exit(1);
  }
}

console.log(`Cookie from the trace        -> GET /dashboard:  ${cookie ? await replay('/dashboard', { cookie }) : 'not in trace'}`);
console.log(`Authorization from the trace -> GET /api/orders: ${authorization ? await replay('/api/orders', { authorization }) : 'not in trace'}`);

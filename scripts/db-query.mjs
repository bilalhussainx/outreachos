// Run a read/write SQL query against Supabase via the Management API.
// Uses SUPABASE_ACCESS_TOKEN from .env. Project ref is hardcoded per project.
//   node scripts/db-query.mjs "select 1;"
import { readFileSync } from 'node:fs';
import https from 'node:https';

function loadEnv() {
  const raw = readFileSync(new URL('../.env', import.meta.url), 'utf8');
  for (const line of raw.split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
}
loadEnv();

const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const REF = 'nlnqovglrijyszimkany';
const query = process.argv[2];
if (!TOKEN || !query) {
  console.error('Need SUPABASE_ACCESS_TOKEN in .env and a SQL arg.');
  process.exit(1);
}

const body = JSON.stringify({ query });
const req = https.request(
  {
    host: 'api.supabase.com',
    path: `/v1/projects/${REF}/database/query`,
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + TOKEN,
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
    },
  },
  (res) => {
    let d = '';
    res.on('data', (c) => (d += c));
    res.on('end', () => {
      try {
        console.log(JSON.stringify(JSON.parse(d), null, 2));
      } catch {
        console.log(d);
      }
      if (res.statusCode >= 300) process.exitCode = 1;
    });
  }
);
req.on('error', (e) => {
  console.error(e.message);
  process.exitCode = 1;
});
req.write(body);
req.end();

// Programmatically create the Unipile webhooks OutreachOS needs.
//   node scripts/unipile-webhooks.mjs https://your-public-url
// The URL MUST be publicly reachable (Unipile pushes events to it) — localhost
// will not work. Use your deployed URL or a tunnel (cloudflared/ngrok).
//
// Creates one webhook per source, all pointing at <url>/api/webhooks/unipile:
//   messaging       -> LinkedIn/IG/etc. replies (inbox + reply-pause)
//   email           -> email replies (inbox)
//   users           -> relation accepted (advance sequence)
//   account_status  -> account health (mark expired/disconnected)
// Skipped: email_tracking (analytics, add later), calendar_event (not needed).
import { readFileSync } from 'node:fs';

function loadEnv() {
  for (const f of ['.env', '.env.local']) {
    try {
      for (const line of readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n')) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
      }
    } catch {}
  }
}
loadEnv();

const BASE = process.env.UNIPILE_API_URL;
const KEY = process.env.UNIPILE_API_KEY;
const publicUrl = (process.argv[2] || process.env.NEXT_PUBLIC_APP_URL || '').replace(/\/$/, '');

if (!BASE || !KEY) {
  console.error('Missing UNIPILE_API_URL / UNIPILE_API_KEY in .env');
  process.exit(1);
}
if (!publicUrl || /localhost|127\.0\.0\.1/.test(publicUrl)) {
  console.error(
    `Refusing: "${publicUrl || '(none)'}" is not publicly reachable.\n` +
      'Pass a public URL: node scripts/unipile-webhooks.mjs https://your-app.vercel.app'
  );
  process.exit(1);
}

const requestUrl = `${publicUrl}/api/webhooks/unipile`;
const SOURCES = ['messaging', 'email', 'users', 'account_status'];

const headers = { 'X-API-KEY': KEY, 'Content-Type': 'application/json', accept: 'application/json' };

async function listExisting() {
  const r = await fetch(`${BASE}/api/v1/webhooks`, { headers });
  const j = await r.json();
  return j.items ?? [];
}

async function create(source) {
  const r = await fetch(`${BASE}/api/v1/webhooks`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      source,
      request_url: requestUrl,
      format: 'json',
      enabled: true,
      name: `outreachos-${source}`,
    }),
  });
  const t = await r.text();
  return { status: r.status, body: t };
}

(async () => {
  console.log('Target webhook URL:', requestUrl);
  const existing = await listExisting();
  const existingForUrl = new Set(
    existing.filter((w) => w.request_url === requestUrl).map((w) => w.source)
  );

  for (const source of SOURCES) {
    if (existingForUrl.has(source)) {
      console.log(`  - ${source}: already exists, skipping`);
      continue;
    }
    const res = await create(source);
    if (res.status >= 200 && res.status < 300) {
      console.log(`  - ${source}: created ✅`);
    } else {
      console.log(`  - ${source}: FAILED (${res.status}) ${res.body.slice(0, 200)}`);
    }
  }
  console.log('Done.');
})();

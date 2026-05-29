// One-off migration runner. Reads DIRECT_URL from .env and applies every
// supabase/migrations/*.sql file in lexical order inside a transaction.
//   node scripts/apply-migrations.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

// Minimal .env loader (no dependency on dotenv).
function loadEnv() {
  const raw = readFileSync(join(root, '.env'), 'utf8');
  for (const line of raw.split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
}
loadEnv();

const connectionString = process.env.DATABASE_URL || process.env.DIRECT_URL;
if (!connectionString) {
  console.error('No DIRECT_URL/DATABASE_URL in .env');
  process.exit(1);
}

const dir = join(root, 'supabase', 'migrations');
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

const run = async () => {
  await client.connect();
  console.log('Connected. Applying', files.length, 'migration(s):');
  for (const file of files) {
    const sql = readFileSync(join(dir, file), 'utf8');
    process.stdout.write(`  - ${file} ... `);
    try {
      await client.query('begin');
      await client.query(sql);
      await client.query('commit');
      console.log('OK');
    } catch (err) {
      await client.query('rollback');
      console.log('FAILED');
      console.error(err.message);
      throw err;
    }
  }
  console.log('All migrations applied.');
};

run()
  .catch((e) => {
    console.error('\nMigration error:', e.message);
    process.exitCode = 1;
  })
  .finally(() => client.end());

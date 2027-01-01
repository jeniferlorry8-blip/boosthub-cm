/**
 * Insert a demo catalogue straight into Postgres (DATABASE_URL).
 * Useful on a fresh database before your first supplier sync.
 * Run: node scripts/seed-services.mjs
 */
import pg from 'pg';
import { readFileSync } from 'node:fs';

function loadEnv() {
  try {
    const text = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
    for (const line of text.split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  } catch {
    /* no .env.local */
  }
}

loadEnv();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is required (see .env.example)');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString });
const q = (text, params) => pool.query(text, params);

const demo = [
  ['IG-1001', 'Instagram Followers (30d refill)', 'Instagram', 'Followers', 0.42, 100, 500000],
  ['IG-1002', 'Instagram Likes', 'Instagram', 'Likes', 0.1, 50, 200000],
  ['IG-1003', 'Instagram Reels Views', 'Instagram', 'Views', 0.04, 1000, 100000000],
  ['IG-1004', 'Instagram Comments', 'Instagram', 'Comments', 0.56, 10, 5000],
  ['TT-2001', 'TikTok Followers (lifetime refill)', 'TikTok', 'Followers', 1.8, 50, 100000],
  ['TT-2002', 'TikTok Likes', 'TikTok', 'Likes', 0.02, 100, 500000],
  ['TT-2003', 'TikTok Views', 'TikTok', 'Views', 0.05, 1000, 50000000],
  ['YT-3001', 'YouTube Subscribers', 'YouTube', 'Subscribers', 0.28, 50, 100000],
  ['YT-3002', 'YouTube Views', 'YouTube', 'Views', 0.22, 1000, 10000000],
  ['YT-3003', 'YouTube Likes', 'YouTube', 'Likes', 0.24, 50, 100000],
  ['FB-4001', 'Facebook Page Likes', 'Facebook', 'Likes', 0.14, 100, 100000],
  ['FB-4002', 'Facebook Post Likes', 'Facebook', 'Likes', 0.14, 50, 100000],
  ['TG-5001', 'Telegram Members', 'Telegram', 'Members', 0.18, 50, 100000],
  ['X-6001', 'X (Twitter) Followers', 'X', 'Followers', 0.9, 50, 50000],
  ['RV-7001', 'Google Reviews 5★', 'Reviews', 'Reviews', 8.0, 5, 100],
];

let inserted = 0;
for (const [id, name, platform, category, rate, min, max] of demo) {
  const { rowCount } = await q(
    `INSERT INTO smm.services (supplier_service_id, name, platform, category, cost_per_1k, min_qty, max_qty, dripfeed, refill, active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,false,'30',true)
     ON CONFLICT (supplier_service_id) DO UPDATE SET
       name = EXCLUDED.name, platform = EXCLUDED.platform, category = EXCLUDED.category,
       cost_per_1k = EXCLUDED.cost_per_1k, min_qty = EXCLUDED.min_qty, max_qty = EXCLUDED.max_qty,
       updated_at = now()`,
    [id, name, platform, category, rate, min, max]
  );
  inserted += rowCount;
}

console.log(`Seed complete: ${inserted} services ready.`);
await pool.end();

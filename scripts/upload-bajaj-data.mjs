// Upload the private Bajaj dataset to a PRIVATE Supabase Storage bucket and print a signed URL for Vercel.
//
//   node scripts/upload-bajaj-data.mjs          (after import-bajaj.py + enrich-bajaj-erp.mjs)
//   node scripts/upload-bajaj-data.mjs --sign   (also mint a fresh 1-year signed URL)
//
// Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from .env.local. Only bajaj.json is uploaded —
// erp-financials.json (internal cost/margin) and backups never leave this machine.
// Re-uploading keeps the same path, so an existing signed URL keeps working; Vercel picks the new file up within ~10 min.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)
  .map(l => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^['"]|['"]$/g, '')]));
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, ''), KEY = env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) throw new Error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing in .env.local');
const BUCKET = 'bajaj-private', OBJECT = 'bajaj.json', FILE = path.join(ROOT, 'data/private/bajaj/bajaj.json');
const H = { Authorization: `Bearer ${KEY}`, apikey: KEY };

async function api(method, p, body, headers = {}) {
  const r = await fetch(`${URL_}/storage/v1/${p}`, { method, headers: { ...H, ...headers }, body });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { ok: r.ok, status: r.status, j };
}

// 1) private bucket (idempotent)
const b = await api('GET', `bucket/${BUCKET}`);
if (!b.ok) {
  const c = await api('POST', 'bucket', JSON.stringify({ id: BUCKET, name: BUCKET, public: false }), { 'Content-Type': 'application/json' });
  if (!c.ok) throw new Error(`create bucket failed: ${c.status} ${JSON.stringify(c.j)}`);
  console.log(`created private bucket ${BUCKET}`);
} else if (b.j.public) throw new Error(`bucket ${BUCKET} is PUBLIC — make it private before uploading`);

// 2) upload (upsert)
const buf = fs.readFileSync(FILE);
const u = await api('POST', `object/${BUCKET}/${OBJECT}`, buf, { 'Content-Type': 'application/json', 'x-upsert': 'true', 'cache-control': 'no-cache' });
if (!u.ok) throw new Error(`upload failed: ${u.status} ${JSON.stringify(u.j)}`);
console.log(`uploaded ${OBJECT} (${(buf.length / 1048576).toFixed(1)} MB) to private bucket ${BUCKET}`);

// 3) signed URL (only when asked — an existing one keeps working across uploads)
if (process.argv.includes('--sign')) {
  const s = await api('POST', `object/sign/${BUCKET}/${OBJECT}`, JSON.stringify({ expiresIn: 365 * 24 * 3600 }), { 'Content-Type': 'application/json' });
  if (!s.ok) throw new Error(`sign failed: ${s.status} ${JSON.stringify(s.j)}`);
  const signed = `${URL_}/storage/v1${s.j.signedURL ?? s.j.signedUrl}`;
  const chk = await fetch(signed); const n = chk.ok ? (await chk.json()).workOrders?.length : null;
  console.log(`signed URL check: ${chk.status}${n ? `, ${n} work orders` : ''}`);
  const unsigned = await fetch(`${URL_}/storage/v1/object/public/${BUCKET}/${OBJECT}`);
  console.log(`public access check (must not be 200): ${unsigned.status}`);
  fs.writeFileSync(path.join(ROOT, 'data/private/bajaj/vercel-data-url.txt'), signed + '\n');
  console.log('signed URL (valid 1 year) written to data/private/bajaj/vercel-data-url.txt — set it as BAJAJ_DATA_URL in Vercel');
}

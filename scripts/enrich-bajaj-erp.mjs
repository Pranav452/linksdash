// Enrich the private Bajaj dataset from the Links ERP (MSSQL, read-only).
//
//   node scripts/enrich-bajaj-erp.mjs            (run after scripts/import-bajaj.py)
//
// Reads MSSQL_LINKS_* from .env.local. Writes:
//   data/private/bajaj/bajaj.json          – work orders gain `erp` (consignee, buyer, BL/HBL, freight terms, billed charges)
//                                            and gap fills (vessel, voyage, bl, hbl, atd) tagged prov.source = 'erp'
//   data/private/bajaj/erp-financials.json – INTERNAL ONLY (billed vs cost vs margin per WO). Never served to the Bajaj login.
// Idempotent: values filled by a previous run are restored before re-applying.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const sql = require('mssql');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const DATA = path.join(ROOT, 'data/private/bajaj/bajaj.json');
const FIN = path.join(ROOT, 'data/private/bajaj/erp-financials.json');
const EXPORTER = 'E100001'; // BAJAJ AUTO LIMITED

const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)
  .map(l => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^['"]|['"]$/g, '')]));
for (const k of ['HOST', 'PORT', 'USER', 'PASSWORD', 'DATABASE']) if (!env[`MSSQL_LINKS_${k}`]) throw new Error(`MSSQL_LINKS_${k} missing in .env.local`);

const s = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : v ?? null) || null;
const iso = v => { const m = s(v)?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
const clean = v => s(v)?.replace(/[\s,.;:]+$/, '') ?? null;
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

async function pull() {
  const pool = await sql.connect({ server: env.MSSQL_LINKS_HOST, port: +env.MSSQL_LINKS_PORT, user: env.MSSQL_LINKS_USER, password: env.MSSQL_LINKS_PASSWORD,
    database: env.MSSQL_LINKS_DATABASE, options: { encrypt: false, trustServerCertificate: true }, requestTimeout: 180000, connectionTimeout: 30000 });
  const JOBS = `SELECT exptno FROM expt_master WHERE expt_exporter='${EXPORTER}' AND (exptno LIKE '30110251%' OR exptno LIKE '30110261%' OR exptno LIKE '32110261%')`;
  const q = async t => (await pool.request().query(t)).recordset;
  const [jobs, inv, cost, cont, ports, parties, cities] = await Promise.all([
    q(`SELECT m.exptno, m.expt_invno, m.expt_consignee, m.expt_buyer, m.expt_frt, m.EXWORKS, m.expt_blno, m.expt_hblno, m.expt_vessel, v.vsl_name, v.vsl_voyno
       FROM expt_master m LEFT JOIN vsl_master v ON v.vsl_rtno = m.expt_vessel WHERE m.exptno IN (${JOBS})`),
    q(`SELECT j.inv_jobno jobno, i.inv_no, i.inv_date, i.inv_cur, i.inv_currate, i.totalamt, i.inv_client, (SELECT COUNT(DISTINCT k.inv_jobno) FROM acc_invjobno k WHERE k.inv_no = i.inv_no) njobs
       FROM acc_invjobno j JOIN acc_invoice i ON i.inv_no = j.inv_no WHERE j.inv_jobno IN (${JOBS})`),
    q(`SELECT pur_jobno jobno, SUM(CAST(pur_amount AS float)) cost FROM acc_purchasedtls WHERE pur_jobno IN (${JOBS}) GROUP BY pur_jobno`),
    q(`SELECT exptno, containerno FROM expt_container1 WHERE exptno IN (${JOBS})`),
    q(`SELECT p.vsl_rtno, p.port, p.sailing FROM vsl_portdtls p WHERE p.vsl_rtno IN (SELECT expt_vessel FROM expt_master WHERE exptno IN (${JOBS}))`),
    q(`SELECT con_code, con_name, con_add1, con_add2, con_add3, con_city, con_country FROM consignee_master
       WHERE con_code IN (SELECT expt_consignee FROM expt_master WHERE exptno IN (${JOBS})) OR con_code IN (SELECT expt_buyer FROM expt_master WHERE exptno IN (${JOBS}))`),
    q(`SELECT city_code, city_name, city_country FROM city_master`),
  ]);
  await pool.close();
  return { jobs, inv, cost, cont, ports, parties, cities };
}

function main(raw) {
  const ds = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const today = ds.today ?? new Date().toISOString().slice(0, 10);
  const S = r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, s(v)]));
  const jobs = raw.jobs.map(S), cont = raw.cont.map(S), ports = raw.ports.map(S), parties = raw.parties.map(S);
  const J = new Map(jobs.map(j => [j.exptno, j]));
  const city = new Map(raw.cities.map(c => [s(c.city_code), { name: s(c.city_name), country: s(c.city_country) }]));
  const party = new Map(parties.map(p => [p.con_code, p]));
  const toParty = code => {
    const p = party.get(code); if (!p?.con_name) return null;
    const c = city.get(p.con_city);
    const title = t => t?.toLowerCase().replace(/\b[a-z]/g, x => x.toUpperCase()) ?? null;
    return { name: clean(p.con_name), address: [p.con_add1, p.con_add2, p.con_add3].map(clean).filter(Boolean).join(', ') || null,
      city: title(c?.name) ?? null, country: title(c?.country) ?? p.con_country ?? null };
  };
  const sailed = new Map(); for (const p of ports) if (p.port === 'NH1' && iso(p.sailing)) sailed.set(p.vsl_rtno, iso(p.sailing));
  const byInv = new Map(), byCont = new Map(), byBl = new Map();
  const add = (m, k, v) => { if (!k) return; k = k.toUpperCase(); if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
  for (const j of jobs) { add(byInv, j.expt_invno, j.exptno); add(byBl, j.expt_blno, j.exptno); add(byBl, j.expt_hblno, j.exptno); }
  for (const c of cont) add(byCont, c.containerno, c.exptno);
  const invByJob = new Map(); for (const i of raw.inv) { const k = s(i.jobno); if (!invByJob.has(k)) invByJob.set(k, []); invByJob.get(k).push(i); }
  const costByJob = new Map(raw.cost.map(c => [s(c.jobno), +c.cost || 0]));

  // 1) revert a previous run's fills
  // bookkeeping of overwritten values lives at dataset level (ds.erpOrig), never inside a work order that an API returns
  const ORIG = ds.erpOrig ?? {};
  for (const w of ds.workOrders) {
    const o0 = ORIG[w.wo] ?? w.erp?.orig; // (w.erp.orig: legacy location)
    if (o0) for (const [f, o] of Object.entries(o0)) { w[f] = o.v; if (o.p === undefined || o.p === null) delete w.prov[f]; else w.prov[f] = o.p; }
    delete w.erp;
  }
  const orig = {};
  // 2) match: strongest key wins (FF job → container → BL → WO number on the ERP invoice field)
  // containers are re-used and WO numbers can repeat across years, so weak keys must also agree on timing:
  // the job's vessel must sail within WINDOW days of the sheet ETD (or stuffing), and the job year must match when it can't be dated
  const WINDOW = 45;
  const dayDiff = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 864e5);
  const jobYear = x => (/^3\d1102\d/.test(x) ? 2020 + Number(x[6]) : null); // 3011026… = 2026
  const fits = (w, x) => {
    const ref = w.etd ?? w.stuffing; if (!ref) return true;
    const sl = sailed.get(J.get(x)?.expt_vessel);
    if (sl) return dayDiff(sl, ref) <= WINDOW;
    const y = jobYear(x); return !y || y === Number(ref.slice(0, 4));
  };
  const matchOf = new Map(); let rejected = 0;
  for (const w of ds.workOrders) {
    let hit = new Set();
    if (w.ffJob && J.has(w.ffJob)) hit.add(w.ffJob); // the sheet's own forwarder job number: trusted
    const weak = keys => { for (const x of keys) if (J.has(x)) { if (fits(w, x)) hit.add(x); else rejected++; } };
    if (!hit.size) for (const c of w.containerList ?? []) weak(byCont.get(c.no.toUpperCase()) ?? []);
    if (!hit.size && w.bl) weak(byBl.get(w.bl.toUpperCase()) ?? []);
    if (!hit.size) weak(byInv.get(String(w.wo).split('/')[0].toUpperCase()) ?? []);
    if (hit.size) matchOf.set(w.wo, [...hit].sort());
  }
  // container-share allocation when one job covers several WOs
  const wosOfJob = new Map();
  for (const [wo, js] of matchOf) for (const x of js) { if (!wosOfJob.has(x)) wosOfJob.set(x, []); wosOfJob.get(x).push(wo); }
  const W = new Map(ds.workOrders.map(w => [w.wo, w]));
  const weight = wo => Math.max(1, W.get(wo)?.nContainers ?? W.get(wo)?.cont ?? 1);
  const share = (x, wo) => { const l = wosOfJob.get(x) ?? [wo]; return weight(wo) / l.reduce((a, b) => a + weight(b), 0); };

  const fin = []; const stat = { matched: 0, consignee: 0, toOrder: 0, billed: 0, fills: { vessel: 0, voyage: 0, bl: 0, hbl: 0, atd: 0 }, status: 0 };
  for (const w of ds.workOrders) {
    const js = matchOf.get(w.wo); if (!js?.length) continue;
    stat.matched++;
    const jj = js.map(x => J.get(x)); const first = k => jj.map(j => j[k]).find(Boolean) ?? null;
    const consignee = toParty(first('expt_consignee')); const toOrder = !!consignee?.name && /^TO (THE )?ORDER/i.test(consignee.name);
    const buyer = toParty(first('expt_buyer'));
    let billedInr = 0, revenueInr = 0, costInr = 0, allocated = false; const invoices = [];
    for (const x of js) {
      const sh = share(x, w.wo); if (sh < 0.999) allocated = true;
      for (const i of invByJob.get(x) ?? []) {
        // an invoice can cover several jobs: split it evenly across them, then by container share across WOs
        const part = 1 / Math.max(1, +i.njobs || 1); if (part < 0.999) allocated = true;
        const inr = (+i.totalamt || 0) * sh * part, usd = s(i.inv_cur) === 'CR124', rate = +s(i.inv_currate) || 0;
        revenueInr += inr;
        if (s(i.inv_client) !== EXPORTER) continue; // billed to another party (overseas agent etc.) — internal revenue only
        billedInr += inr;
        invoices.push({ no: s(i.inv_no), date: iso(i.inv_date), cur: usd ? 'USD' : 'INR', amount: Math.round((usd && rate ? inr / rate : inr) * 100) / 100, inr: Math.round(inr) });
      }
      costInr += (costByJob.get(x) ?? 0) * sh;
    }
    const ref = w.etd ?? w.stuffing;
    const sail = jj.map(j => sailed.get(j.expt_vessel)).filter(d => d && (!ref || dayDiff(d, ref) <= WINDOW)).sort()[0] ?? null;
    w.erp = { jobs: js, consignee: toOrder ? { name: 'To order', address: null, city: null, country: null } : consignee, toOrder, buyer,
      mbl: first('expt_blno'), hbl: first('expt_hblno'),
      freightTerms: first('expt_frt') === 'CC' ? 'Collect' : first('expt_frt') === 'PP' ? 'Prepaid' : null, exWorks: jj.some(j => j.EXWORKS === 'EX'),
      billed: billedInr > 0 ? { inr: Math.round(billedInr), invoices: invoices.sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')), allocated } : null,
      sailed: sail };
    const O = (orig[w.wo] = {});
    if (consignee) stat.consignee++; if (toOrder) stat.toOrder++; if (billedInr > 0) stat.billed++;
    const method = `Links job ${js.join(', ')}`;
    const fill = (f, v, m = method) => { if (w[f] || !v) return; O[f] = { v: w[f] ?? null, p: w.prov[f] ?? null }; w[f] = v; w.prov[f] = { source: 'erp', method: m }; stat.fills[f]++; };
    fill('vessel', first('vsl_name')); fill('voyage', first('vsl_voyno')); fill('bl', w.erp.mbl); fill('hbl', w.erp.hbl);
    if (sail && sail <= today) fill('atd', sail, `${method}: vessel sailing date at Nhava Sheva`);
    // a newly known departure re-bases an estimated ETA / ATA and the status (same rules as the sheet importer)
    if (O.atd) {
      const lane = ds.lanes?.[w.pod];
      for (const f of ['eta', 'ata', 'status', 'statusEst']) if (!(f in O)) O[f] = { v: w[f] ?? null, p: w.prov[f] ?? null };
      if (lane && (!w.prov.eta || w.prov.eta.source === 'estimated')) { w.eta = addDays(w.atd, lane.transit); w.prov.eta = { source: 'estimated', method: `Actual sailing date + ${lane.transit} d typical Nhava Sheva → ${lane.name} transit` }; }
      if (!w.ata && w.eta && w.eta < today) { w.ata = w.eta; w.prov.ata = { source: w.prov.eta?.source ?? 'estimated', method: 'ETA has passed: arrival assumed on ETA' }; }
      const st = w.ata && w.ata <= today ? 'Arrived' : w.atd <= today ? 'In transit' : w.status;
      if (st !== w.status) stat.status++;
      w.status = st; w.statusEst = (st === 'Arrived' || st === 'In transit') && (w.prov.ata ?? w.prov.eta)?.source === 'estimated';
    }
    if (!Object.keys(O).length) delete orig[w.wo];
    fin.push({ wo: w.wo, jobs: js, billedToBajajInr: Math.round(billedInr), revenueInr: Math.round(revenueInr), costInr: Math.round(costInr), marginInr: Math.round(revenueInr - costInr), allocated });
  }
  ds.erpOrig = orig; ds.erpEnrichedAt = new Date().toISOString();
  fs.copyFileSync(DATA, DATA.replace(/\.json$/, '.pre-erp.json'));
  fs.writeFileSync(DATA, JSON.stringify(ds));
  const tot = fin.reduce((a, f) => ({ billedToBajaj: a.billedToBajaj + f.billedToBajajInr, revenue: a.revenue + f.revenueInr, cost: a.cost + f.costInr }), { billedToBajaj: 0, revenue: 0, cost: 0 });
  fs.writeFileSync(FIN, JSON.stringify({ generatedAt: ds.erpEnrichedAt, note: 'INTERNAL — Links billed vs cost per Bajaj work order. Do not serve to the client.', totals: { ...tot, margin: tot.revenue - tot.cost }, rows: fin }, null, 1));
  console.log(JSON.stringify({ workOrders: ds.workOrders.length, ...stat, rejectedWeakMatches: rejected, internalTotals: { billedToBajajInr: tot.billedToBajaj, revenueInr: tot.revenue, costInr: tot.cost, marginInr: tot.revenue - tot.cost } }, null, 1));
}

pull().then(main).catch(e => { console.error('enrich failed:', e.message); process.exit(1); });

// Bajaj overview aggregates (server only). Pure functions over the cached dataset; O(n) per request.
import type { Dataset, WO, Charge, Buffer } from './store';
import { TODAY, partyOf, billedOf } from './store';
import { coreName } from './names';
import { ctrs, units, cutoff, payBucket, DAY } from './query';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "2026-03" -> "Mar 26" */
export const monthLabel = (m: string) => `${MON[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const dd = (a: string | null, b: string | null) => (a && b ? (Date.parse(b) - Date.parse(a)) / DAY : null);
const nums = (xs: (number | null)[]) => xs.filter((x): x is number => x != null && Number.isFinite(x));
const avg = (xs: (number | null)[]) => { const v = nums(xs); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const med = (xs: (number | null)[]) => { const v = nums(xs).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);
const PLANT_RE = /^[A-Z]{1,2}\d{2}$/;

export type BRow = { key: string; label: string; v: number; wos: number; share: number; sub?: string; filter?: string };

// ---------- dimensions (used by the overview cards and the paged "View all" endpoint) ----------
type WoDim = { kind: 'wo'; title: string; measure: 'containers' | 'units'; filter?: string; key: (w: WO) => string | null; label?: (k: string, ds: Dataset) => string; sub?: (k: string, ds: Dataset) => string | undefined };
type ChDim = { kind: 'charges'; title: string; measure: 'inr'; key: (c: Charge) => string | null };
type BfDim = { kind: 'buffer'; title: string; measure: 'cases'; key: (b: Buffer) => string | null };
export const DIMS: Record<string, WoDim | ChDim | BfDim> = {
  country: { kind: 'wo', title: 'Destination countries', measure: 'containers', filter: 'country', key: w => w.country },
  pod: { kind: 'wo', title: 'Ports of discharge', measure: 'containers', filter: 'pod', key: w => w.pod ?? (w.portRaw ? `raw:${w.portRaw}` : null), label: (k, ds) => (k.startsWith('raw:') ? k.slice(4) : ds.lanes[k]?.name ?? k), sub: k => (k.startsWith('raw:') ? 'unmapped' : k) },
  line: { kind: 'wo', title: 'Shipping lines', measure: 'containers', filter: 'line', key: w => w.line },
  agent: { kind: 'wo', title: 'Forwarding agents', measure: 'containers', key: w => w.agent },
  transporter: { kind: 'wo', title: 'Pre-carriage transporters', measure: 'containers', key: w => w.transporter },
  tab: { kind: 'wo', title: 'Business lines', measure: 'containers', filter: 'tab', key: w => w.tab },
  cargo: { kind: 'wo', title: 'Cargo types', measure: 'containers', filter: 'cargo', key: w => w.cargo, sub: k => ({ CKD: 'completely knocked down', SKD: 'semi knocked down', PLP: 'parts / kits', SP: 'spare parts', CBU: 'built-up units' } as Record<string, string>)[k] },
  plant: { kind: 'wo', title: 'Plants', measure: 'containers', filter: 'plant', key: w => w.plant, sub: k => (PLANT_RE.test(k) ? undefined : 'unrecognised code') },
  gate: { kind: 'wo', title: 'POL terminals (Nhava Sheva)', measure: 'containers', filter: 'gate', key: w => w.polGate },
  consignee: { kind: 'wo', title: 'Consignees', measure: 'containers', filter: 'q', key: w => { const n = partyOf(w)?.name; return n ? coreName(n) : null; }, label: (k, ds) => parties(ds).get(k)?.label ?? k, sub: (k, ds) => parties(ds).get(k)?.at },
  model: { kind: 'wo', title: 'Vehicle models', measure: 'units', filter: 'model', key: w => w.family, label: (k, ds) => ds.families[k]?.label ?? k, sub: (k, ds) => ds.families[k]?.category },
  detention: { kind: 'charges', title: 'Detention by destination', measure: 'inr', key: c => c.country },
  buffer: { kind: 'buffer', title: 'Buffer reasons', measure: 'cases', key: b => b.reasonGroup },
};
export const NP = 'Not provided';
/** consignee core name -> most frequent full spelling, place and country; built once per dataset */
const PARTIES = new WeakMap<Dataset, Map<string, { label: string; at?: string; country: string | null }>>();
function parties(ds: Dataset) {
  let m = PARTIES.get(ds); if (m) return m;
  const top = (c: Map<string, number>) => [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const acc = new Map<string, { names: Map<string, number>; at: Map<string, number>; country: Map<string, number> }>();
  for (const w of ds.workOrders) {
    const p = partyOf(w); if (!p) continue; const k = coreName(p.name);
    const e = acc.get(k) ?? { names: new Map(), at: new Map(), country: new Map() }; acc.set(k, e);
    const bump = (mm: Map<string, number>, v: string | null | undefined) => { if (v) mm.set(v, (mm.get(v) ?? 0) + 1); };
    bump(e.names, p.name); bump(e.at, [p.city, p.country].filter(Boolean).join(', ')); bump(e.country, p.country);
  }
  m = new Map([...acc.entries()].map(([k, e]) => [k, { label: top(e.names) ?? k, at: top(e.at), country: top(e.country) ?? null }])); PARTIES.set(ds, m); return m;
}

function woIndex(l: WO[]) { return new Set(l.map(w => w.wo)); }
export function chargesOf(ds: Dataset, l: WO[]) { const s = woIndex(l); return ds.charges.filter(c => s.has(c.wo)); }
export function bufferOf(ds: Dataset, l: WO[]) { const out: Buffer[] = []; l.forEach(w => w.bufferIds.forEach(i => { const b = ds.buffer[i]; if (b) out.push(b); })); return out; }

/** full sorted breakdown of one dimension over the filtered work orders */
export function breakdown(ds: Dataset, l: WO[], dim: string): BRow[] {
  const d = DIMS[dim]; if (!d) return [];
  const m = new Map<string, { v: number; wos: number }>();
  const bump = (k: string | null, v: number) => { const key = k || NP; const e = m.get(key) ?? { v: 0, wos: 0 }; e.v += v; e.wos += 1; m.set(key, e); };
  if (d.kind === 'wo') l.forEach(w => bump(d.key(w), d.measure === 'units' ? units(w) : ctrs(w)));
  else if (d.kind === 'charges') chargesOf(ds, l).forEach(c => bump(d.key(c), c.total ?? 0));
  else bufferOf(ds, l).forEach(b => bump(d.key(b), 1));
  const tot = [...m.values()].reduce((s, x) => s + x.v, 0) || 1;
  const rows = [...m.entries()].map(([k, x]) => {
    const wd = d.kind === 'wo' ? d : null;
    return { key: k, label: k === NP ? NP : wd?.label ? wd.label(k, ds) : k, v: x.v, wos: x.wos, share: (x.v / tot) * 100, sub: k === NP ? undefined : wd?.sub?.(k, ds),
      filter: wd?.filter && k !== NP && !k.startsWith('raw:') ? `${wd.filter}=${encodeURIComponent(k)}` : undefined };
  });
  return rows.sort((a, b) => b.v - a.v || b.wos - a.wos);
}
const top = (rows: BRow[], n = 8) => ({ rows: rows.slice(0, n), n: rows.length });

// ---------- overview ----------
export function overviewV2(ds: Dataset, l: WO[]) {
  const sum = (f: (w: WO) => number) => l.reduce((s, w) => s + f(w), 0);
  const cnt = (f: (w: WO) => boolean) => l.reduce((s, w) => s + (f(w) ? 1 : 0), 0);
  const pct = (a: number, b: number) => (b ? (a / b) * 100 : null);
  const charges = chargesOf(ds, l), buffer = bufferOf(ds, l);

  // monthly: stuffing vs ETD (containers)
  const mm = new Map<string, { stuffed: number; sailed: number; wos: number }>();
  const mget = (k: string) => { let e = mm.get(k); if (!e) { e = { stuffed: 0, sailed: 0, wos: 0 }; mm.set(k, e); } return e; };
  l.forEach(w => { if (w.stuffing) { const e = mget(w.stuffing.slice(0, 7)); e.stuffed += ctrs(w); e.wos += 1; } if (w.etd) mget(w.etd.slice(0, 7)).sailed += ctrs(w); });
  const trend = [...mm.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => ({ key: k, label: monthLabel(k), ...v }));

  // ETD slip DO ETD -> current ETD
  const slips = nums(l.map(w => dd(w.doEtd, w.curEtd)));
  const BINS: [string, (x: number) => boolean][] = [['Early', x => x < 0], ['On plan', x => x === 0], ['1–2 d', x => x > 0 && x <= 2], ['3–5 d', x => x > 2 && x <= 5], ['6–10 d', x => x > 5 && x <= 10], ['11–20 d', x => x > 10 && x <= 20], ['> 20 d', x => x > 20]];
  const slipBins = BINS.map(([label, f]) => ({ label, n: slips.filter(f).length }));

  // gate cut-off
  const co = { on: cnt(w => cutoff(w) === 'On time'), late: cnt(w => cutoff(w) === 'Late'), unknown: cnt(w => cutoff(w) === 'Unknown') };
  const gates = new Map<string, { on: number; n: number }>();
  l.forEach(w => { const c = cutoff(w); if (c === 'Unknown' || !w.polGate) return; const e = gates.get(w.polGate) ?? { on: 0, n: 0 }; e.n++; if (c === 'On time') e.on++; gates.set(w.polGate, e); });
  const byGate = [...gates.entries()].map(([k, e]) => ({ key: k, label: k, v: (e.on / e.n) * 100, wos: e.n, share: 0, sub: `${e.n} gated`, filter: `gate=${encodeURIComponent(k)}` })).sort((a, b) => b.wos - a.wos).slice(0, 6);

  // pre-carriage by transporter (pick-up -> gated in, days)
  const tr = new Map<string, number[]>();
  l.forEach(w => { const x = dd(w.pickup, w.gatedIn); if (x == null || x < 0 || !w.transporter) return; const a = tr.get(w.transporter) ?? []; a.push(x); tr.set(w.transporter, a); });
  const byTransporter = [...tr.entries()].filter(([, a]) => a.length >= 3).map(([k, a]) => ({ key: k, label: k, v: avg(a) ?? 0, wos: a.length, share: 0, sub: `${a.length} WOs` })).sort((a, b) => b.wos - a.wos);

  // transit by destination (median days; lane-typical where no carrier event)
  const tc = new Map<string, { d: number[]; c: number }>();
  l.forEach(w => { if (!w.country || w.transitDays == null) return; const e = tc.get(w.country) ?? { d: [], c: 0 }; e.d.push(w.transitDays); e.c += ctrs(w); tc.set(w.country, e); });
  const transit = [...tc.entries()].sort((a, b) => b[1].c - a[1].c).slice(0, 8).map(([k, e]) => ({ key: k, label: k, v: med(e.d) ?? 0, wos: e.d.length, share: 0, sub: `${e.d.length} WOs`, filter: `country=${encodeURIComponent(k)}` }));

  // carrier scorecard
  const lines = new Map<string, WO[]>(); l.forEach(w => { const k = w.line || NP; const a = lines.get(k) ?? []; a.push(w); lines.set(k, a); });
  const detByLine = new Map<string, number>(); charges.forEach(c => detByLine.set(c.line || NP, (detByLine.get(c.line || NP) ?? 0) + (c.total ?? 0)));
  const totC = sum(ctrs) || 1;
  const carriers = [...lines.entries()].map(([k, ws]) => {
    const s = nums(ws.map(w => dd(w.doEtd, w.curEtd))), known = ws.filter(w => cutoff(w) !== 'Unknown');
    return { line: k, wos: ws.length, containers: ws.reduce((a, w) => a + ctrs(w), 0), share: (ws.reduce((a, w) => a + ctrs(w), 0) / totC) * 100, slipMed: med(s), slipped5: s.length ? (s.filter(x => x > 5).length / s.length) * 100 : null,
      cutoffOn: known.length ? (known.filter(w => cutoff(w) === 'On time').length / known.length) * 100 : null, live: ws.filter(w => w.live).length, detention: detByLine.get(k) ?? 0 };
  }).sort((a, b) => b.containers - a.containers);

  // provenance / data confidence
  const src = (f: string) => ({ sheet: cnt(w => !!(w as unknown as Record<string, unknown>)[f] && w.prov[f]?.source === 'sheet'), live: cnt(w => !!(w as unknown as Record<string, unknown>)[f] && w.prov[f]?.source === 'carrier-live'), est: cnt(w => !!(w as unknown as Record<string, unknown>)[f] && w.prov[f]?.source === 'estimated'), none: cnt(w => !(w as unknown as Record<string, unknown>)[f]) });

  const legs: [string, keyof WO, keyof WO][] = [['Pick-up → reported', 'pickup', 'reported'], ['Reported → gated in', 'reported', 'gatedIn'], ['Gated in → on board', 'gatedIn', 'sob'], ['Pick-up → on board', 'pickup', 'sob']];
  const bufTat = nums(buffer.map(b => b.tatBuffer));

  return {
    n: l.length, today: TODAY,
    snapshot: {
      planned: cnt(w => w.status === 'Planned'), preCarriage: cnt(w => w.status === 'Pre-carriage'), gatedIn: cnt(w => w.status === 'Gated in'), inTransit: cnt(w => w.status === 'In transit'),
      arriving14: cnt(w => w.status !== 'Arrived' && !!w.eta && w.eta >= TODAY && w.eta <= addDays(TODAY, 14)), lateCutoff: co.late,
      slipped: slips.filter(x => x > 0).length, detentionWos: new Set(charges.map(c => c.wo)).size,
    },
    tiles: { wos: l.length, containers: sum(ctrs), teu: sum(w => w.teu), units: sum(units), countries: new Set(l.map(w => w.country).filter(Boolean)).size, ports: new Set(l.map(w => w.pod).filter(Boolean)).size,
      estT: sum(w => w.estKg ?? 0) / 1000, estCbm: sum(w => w.estCbm ?? 0), estN: cnt(w => w.estKg != null), estCo2T: sum(w => w.co2eKg ?? 0) / 1000, co2N: cnt(w => w.co2eKg != null) },
    exec: {
      cutoff: { ...co, pct: pct(co.on, co.on + co.late), avgLateDays: avg(l.filter(w => cutoff(w) === 'Late').map(w => dd(w.gateCutoff, w.gatedIn))), byGate },
      slip: { bins: slipBins, n: slips.length, median: med(slips), slippedPct: pct(slips.filter(x => x > 0).length, slips.length), max: slips.length ? Math.max(...slips) : null },
      legs: legs.map(([label, a, b]) => { const xs = l.map(w => dd(w[a] as string | null, w[b] as string | null)).filter(x => x == null || x >= 0); return { label, avg: avg(xs), med: med(xs), n: nums(xs).length }; }),
      transporters: top(byTransporter), pickGate: (() => { const xs = l.map(w => dd(w.pickup, w.gatedIn)).filter(x => x == null || x >= 0); return { avg: avg(xs), med: med(xs), n: nums(xs).length }; })(),
    },
    trend,
    status: (['Planned', 'Pre-carriage', 'Gated in', 'In transit', 'Arrived'] as const).map(s => ({ label: s, v: cnt(w => w.status === s), est: cnt(w => w.status === s && w.statusEst) })),
    dims: { country: top(breakdown(ds, l, 'country')), pod: top(breakdown(ds, l, 'pod')), agent: top(breakdown(ds, l, 'agent')), tab: top(breakdown(ds, l, 'tab'), 6), cargo: top(breakdown(ds, l, 'cargo'), 6), plant: top(breakdown(ds, l, 'plant'), 6), model: top(breakdown(ds, l, 'model').filter(r => r.v > 0), 6), line: { n: carriers.length } },
    transit,
    carriers: carriers.slice(0, 8),
    buffer: { cases: buffer.length, wos: new Set(buffer.map(b => b.wo)).size, tatMed: med(bufTat), over30: bufTat.filter(x => x > 30).length, reasons: top(breakdown(ds, l, 'buffer'), 8) },
    billed: (() => { const xs = l.map(billedOf).filter((x): x is number => x != null); return { total: xs.reduce((a, x) => a + x, 0), wos: xs.length, perCtr: (() => { const c = l.reduce((a, w) => a + (billedOf(w) != null ? ctrs(w) : 0), 0); return c ? xs.reduce((a, x) => a + x, 0) / c : null; })() }; })(),
    consignees: (() => { const r = breakdown(ds, l, 'consignee').filter(x => x.key !== NP), pm = parties(ds); return { rows: r.slice(0, 8).map(x => ({ ...x, country: pm.get(x.key)?.country ?? null })), n: r.length }; })(),
    detention: { cases: charges.length, total: charges.reduce((s, c) => s + (c.total ?? 0), 0), daysMed: med(charges.map(c => c.detentionDays)), perDayMed: med(charges.map(c => c.perDay)), byCountry: top(breakdown(ds, l, 'detention'), 8) },
    docs: [['VGM submitted', cnt(w => !!w.vgm)], ['SI submitted', cnt(w => !!w.si)], ['Shipping bill', cnt(w => !!w.sb)], ['BL issued', cnt(w => !!w.bl)], ['BL dated', cnt(w => !!w.blDate)], ['BL handed over', cnt(w => !!w.blHandover)]].map(([label, v]) => ({ label: label as string, v: pct(v as number, l.length) ?? 0 })),
    pay: (() => { const m = new Map<string, number>(); l.forEach(w => { const k = payBucket(w.payStatus); m.set(k, (m.get(k) ?? 0) + 1); }); return [...m.entries()].map(([label, v]) => ({ label, v })).sort((a, b) => b.v - a.v); })(),
    confidence: { eta: src('eta'), ata: src('ata'), status: { live: cnt(w => w.prov.status?.source === 'carrier-live'), est: cnt(w => w.prov.status?.source !== 'carrier-live' && w.statusEst), milestones: cnt(w => w.prov.status?.source !== 'carrier-live' && !w.statusEst) }, liveQueried: cnt(w => !!w.live), weightEst: cnt(w => w.estKg != null), co2Est: cnt(w => w.co2eKg != null) },
  };
}
export type OverviewV2 = ReturnType<typeof overviewV2>;

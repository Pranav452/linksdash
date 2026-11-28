// Server-side benchmarks for the per-work-order file: lane (POD) and business-line medians, computed once per
// loaded dataset (the dataset object is cached for 10 min by store.ts, so a WeakMap keyed on it is the cache).
import type { Dataset, WO } from './store';
import { cutoff } from './query';

export const DAY = 86400000;
export const days = (a: string | null | undefined, b: string | null | undefined) => (a && b ? Math.round((Date.parse(b) - Date.parse(a)) / DAY) : null);
const median = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null && Number.isFinite(x)).sort((a, b) => a - b); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const mean = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null && Number.isFinite(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const count = (xs: (number | null)[]) => xs.filter(x => x != null && Number.isFinite(x)).length;

export const LEGS = [
  { key: 'pickupReported', label: 'Pick-up → reported at Nhava Sheva', from: 'pickup', to: 'reported' },
  { key: 'reportedGated', label: 'Reported → gated in', from: 'reported', to: 'gatedIn' },
  { key: 'gatedSob', label: 'Gated in → shipped on board', from: 'gatedIn', to: 'sob' },
] as const;
type LegKey = (typeof LEGS)[number]['key'];
const legOf = (w: WO, k: LegKey) => { const l = LEGS.find(x => x.key === k)!; const v = days(w[l.from], w[l.to]); return v != null && v >= 0 && v < 120 ? v : null; };

/** actual / sheet transit in days (ATA−ATD else ETA−ETD); est flags whether the arrival side is an estimate */
export function transitOf(w: WO) {
  const fromSheet = (w.prov.eta?.source ?? 'estimated') !== 'estimated';
  const d = days(w.atd ?? w.etd, w.eta);
  return { days: d != null && d > 0 && d < 120 ? d : null, est: !fromSheet };
}
const slipOf = (w: WO) => { const v = days(w.doEtd, w.curEtd); return v != null && Math.abs(v) < 90 ? v : null; };
const co2PerTeu = (w: WO) => (w.co2eKg && w.teu ? w.co2eKg / w.teu : null);

export type Stat = { med: number | null; n: number };
export type GroupBench = { n: number; legs: Record<LegKey, Stat>; transitSheet: Stat; slip: Stat; cutoffOnTimePct: number | null; co2PerTeuAvg: number | null; co2AvgKg: number | null; co2N: number; bufferPct: number; chargesPct: number };
export type Corr = { field: string; raw: string; value: string | null; kind: string };
type Bench = { lane: Map<string, GroupBench>; line: Map<string, GroupBench>; all: GroupBench; corrections: Map<string, Corr[]>; buffer: { tatMed: number | null; gateMed: number | null; n: number }; charges: { perDayMed: number | null; payableMed: number | null; n: number } };
const CACHE = new WeakMap<Dataset, Bench>();

function bench(l: WO[], chargeWos: Set<string>): GroupBench {
  const legs = Object.fromEntries(LEGS.map(g => { const xs = l.map(w => legOf(w, g.key)); return [g.key, { med: median(xs), n: count(xs) }]; })) as Record<LegKey, Stat>;
  const tr = l.filter(w => (w.prov.eta?.source ?? 'estimated') !== 'estimated').map(w => transitOf(w).days);
  const sl = l.map(slipOf);
  const known = l.filter(w => cutoff(w) !== 'Unknown');
  const co2 = l.map(co2PerTeu);
  return {
    n: l.length, legs, transitSheet: { med: median(tr), n: count(tr) }, slip: { med: median(sl), n: count(sl) },
    cutoffOnTimePct: known.length ? (100 * known.filter(w => cutoff(w) === 'On time').length) / known.length : null,
    co2PerTeuAvg: mean(co2), co2AvgKg: mean(l.map(w => w.co2eKg)), co2N: count(co2),
    bufferPct: l.length ? (100 * l.filter(w => w.bufferIds.length).length) / l.length : 0, chargesPct: l.length ? (100 * l.filter(w => chargeWos.has(w.wo)).length) / l.length : 0,
  };
}

export function benchmarks(ds: Dataset): Bench {
  const hit = CACHE.get(ds); if (hit) return hit;
  const chargeWos = new Set(ds.charges.map(c => c.wo));
  const by = (key: (w: WO) => string | null) => { const m = new Map<string, WO[]>(); for (const w of ds.workOrders) { const k = key(w); if (!k) continue; const a = m.get(k); if (a) a.push(w); else m.set(k, [w]); } return new Map([...m].map(([k, l]) => [k, bench(l, chargeWos)])); };
  const corrections = new Map<string, Corr[]>();
  const ex = (ds.quality?.examples ?? {}) as Record<string, { wo: string; raw: string; kind: string; value: string | null }[]>;
  for (const [field, rows] of Object.entries(ex)) for (const r of rows ?? []) { if (!r?.wo) continue; const a = corrections.get(r.wo) ?? []; a.push({ field, raw: String(r.raw ?? ''), value: r.value == null ? null : String(r.value), kind: r.kind }); corrections.set(r.wo, a); }
  const b: Bench = { lane: by(w => w.pod), line: by(w => w.tab), all: bench(ds.workOrders, chargeWos), corrections,
    buffer: { tatMed: median(ds.buffer.map(x => x.tatBuffer)), gateMed: median(ds.buffer.map(x => x.tatGateOpen)), n: ds.buffer.length },
    charges: { perDayMed: median(ds.charges.map(x => x.perDay)), payableMed: median(ds.charges.map(x => x.payable)), n: ds.charges.length } };
  CACHE.set(ds, b); return b;
}
export const legsOf = (w: WO) => Object.fromEntries(LEGS.map(g => [g.key, legOf(w, g.key)])) as Record<LegKey, number | null>;
export { slipOf, co2PerTeu };

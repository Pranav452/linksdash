import type { Dataset, WO } from './store';
import { ctrs, units, gridRow } from './query';
import type { UnitKind } from '@/components/bajaj/loadTypes';

export const kindOf = (category: string | null | undefined, key?: string | null): UnitKind =>
  key === 'SPARE_PARTS' || category === 'parts' ? 'parts' : category === '3-wheeler' ? '3w' : 'bike';

// ---------- variant names: the sheet carries free-typed vehicle descriptions (typos, "- FRAMES" / "PARTS" suffixes, brand repeated) ----------
const osa = (a: string, b: string) => { // optimal-string-alignment distance, early exit above 1
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
};
const PACK = /^(PARTS?|FRAMES?|FRAMS|SPARES?|KITS?)$/;
const KEEP_UP = /\d|^(ABS|FI|TD|DC|SC|CNG|LPG|DSL|KS|ES|AW|DI|KTM|CT|NS|RS|RE|AL|BM|EV|XC|X|R|N)$/;
const title = (t: string) => (KEEP_UP.test(t) ? t : t[0] + t.slice(1).toLowerCase());
/** clean, de-duplicated variant names, most-shipped first; drops names that only repeat the model name and one-off entries on large models */
export function cleanVariants(vehs: (string | null | undefined)[], label: string): string[] {
  const count = new Map<string, number>(); vehs.forEach(v => v && count.set(v, (count.get(v) ?? 0) + 1));
  const total = vehs.filter(Boolean).length, raw = [...count.entries()].sort((a, b) => b[1] - a[1]);
  const split = (v: string) => v.toUpperCase().replace(/[-=_/()]+/g, ' ').split(/\s+/).filter(t => t && !/^WA\d\d$/.test(t));
  const toks = (v: string) => split(v).filter((t, i, a) => !PACK.test(t) && t !== a[i - 1]);
  const freq = new Map<string, number>(); toks(label).forEach(t => freq.set(t, 1e6));
  raw.forEach(([v, n]) => split(v).forEach(t => freq.set(t, (freq.get(t) ?? 0) + n)));
  const best = (t: string) => { const f = freq.get(t) ?? 0; let b: string | null = null;
    for (const [v, fv] of freq) if (v !== t && v.length >= 3 && fv >= 2 * f && osa(t, v) <= 1 && (!b || fv > freq.get(b)!)) b = v; return b; };
  const fix = (t: string): string[] => {
    if (t.length < 4) return [t];
    const b = best(t); if (b) return [b];
    if (t.length >= 9) for (let k = 4; k <= t.length - 4; k++) { const a = t.slice(0, k), c = t.slice(k); const fa = freq.has(a) && freq.get(a)! > 1 ? a : best(a), fc = freq.has(c) && freq.get(c)! > 1 ? c : best(c); if (fa && fc) return [fa, fc]; }
    return [t];
  };
  const cmp = (ts: string[]) => new Set(ts.join(' ').replace(/(\d)([A-Z])/g, '$1 $2').replace(/([A-Z])(\d)/g, '$1 $2').split(' '));
  const L = cmp(toks(label)), sub = (a: Set<string>, b: Set<string>) => [...a].every(x => b.has(x));
  const out: { ts: string[]; c: Set<string>; n: number }[] = [];
  for (const [v, n] of raw) {
    const ts = split(v).flatMap(fix).filter((t, i, a) => !PACK.test(t) && t !== a[i - 1]); if (!ts.length) continue;
    const c = cmp(ts); if (sub(c, L)) continue;
    const dup = out.find(o => (sub(c, o.c) && sub(new Set([...o.c].filter(x => !c.has(x))), L)) || (sub(o.c, c) && sub(new Set([...c].filter(x => !o.c.has(x))), L)));
    if (dup) { dup.n += n; if (c.size > dup.c.size) { dup.ts = ts; dup.c = c; } continue; }
    out.push({ ts, c, n });
  }
  return out.filter(o => total < 20 || o.n > 1).sort((a, b) => b.n - a.n).map(o => o.ts.map(title).join(' ')).slice(0, 12);
}

function stats(ds: Dataset, key: string, l: WO[]) {
  const f = ds.families[key];
  const u = l.reduce((s, w) => s + units(w), 0), c = l.reduce((s, w) => s + ctrs(w), 0);
  const dest = new Map<string, number>(); l.forEach(w => w.country && dest.set(w.country, (dest.get(w.country) ?? 0) + ctrs(w)));
  const byState = new Map<string, { u: number; c: number }>();
  l.filter(w => units(w) && ctrs(w) && w.ctype !== 'LCL').forEach(w => { const s = byState.get(w.packState) ?? { u: 0, c: 0 }; s.u += units(w); s.c += ctrs(w) * (w.ctype === '20GP' ? 0.5 : 1); byState.set(w.packState, s); });
  const upc = [...byState.entries()].map(([state, s]) => ({ state, achieved: s.c ? s.u / s.c : null }));
  // typical CBU fit in a 40HC: crates laid flat, 2 tiers where height allows
  const [L, W, H] = ds.boxes['40HC'].inner;
  const typicalCbu = f && f.crate ? Math.max(Math.floor(L / f.crate[0]) * Math.floor(W / f.crate[1]), Math.floor(L / f.crate[1]) * Math.floor(W / f.crate[0])) * Math.max(1, Math.floor(H / f.crate[2])) : null;
  const unitKgs = l.map(w => w.unitKg).filter((x): x is number => x != null).sort((a, b) => a - b);
  const months = new Map<string, number>(); l.forEach(w => { const m = (w.stuffing ?? w.etd ?? '').slice(0, 7); if (m) months.set(m, (months.get(m) ?? 0) + (units(w) || ctrs(w))); });
  return { key, label: f?.label ?? key, category: f?.category ?? null, kind: kindOf(f?.category, key), kerbKg: f?.kerbKg ?? null, crate: f?.crate ?? null,
    estUnitKg: unitKgs.length ? unitKgs[Math.floor(unitKgs.length / 2)] : null, wos: l.length, units: u, containers: c, teu: l.reduce((s, w) => s + w.teu, 0),
    estT: l.reduce((s, w) => s + (w.estKg ?? 0), 0) / 1000, topDest: [...dest.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([country, containers]) => ({ country, containers })),
    upc, typicalCbu, trend: [...months.entries()].sort().map(([label, v]) => ({ label, v })), variants: cleanVariants(l.map(w => w.veh), f?.label ?? key),
    states: [...new Set(l.map(w => w.packState))] };
}
/** filter-aware model list: one pass to group, month axis shared by every card so sparklines are comparable */
export function modelsSummary(ds: Dataset, list: WO[] = ds.workOrders) {
  const by = new Map<string, WO[]>(); list.forEach(w => { if (!w.family) return; const a = by.get(w.family); if (a) a.push(w); else by.set(w.family, [w]); });
  const months = [...new Set(list.map(w => (w.stuffing ?? w.etd ?? '').slice(0, 7)).filter(Boolean))].sort();
  const models = [...by.entries()].map(([k, l]) => {
    const s = stats(ds, k, l); const per = new Map<string, number>();
    l.forEach(w => { const m = (w.stuffing ?? w.etd ?? '').slice(0, 7); if (m) per.set(m, (per.get(m) ?? 0) + ctrs(w)); });
    const pieces = s.kind === 'parts' ? l.reduce((a, w) => a + (w.qty ?? 0), 0) : null;
    return { ...s, trend: undefined, pieces, spark: months.map(m => per.get(m) ?? 0) };
  });
  return { models, months };
}
export function modelDetail(ds: Dataset, key: string, page: number) {
  const l = ds.workOrders.filter(w => w.family === key); if (!l.length) return null;
  const rows = l.map(w => gridRow(ds, w)).sort((a, b) => (b.etd ?? '').localeCompare(a.etd ?? ''));
  return { ...stats(ds, key, l), rows: rows.slice((page - 1) * 20, page * 20), total: rows.length, page, pages: Math.max(1, Math.ceil(rows.length / 20)) };
}

import type { Dataset, WO } from './store';
import { ctrs, units, gridRow } from './query';
import type { UnitKind } from '@/components/bajaj/loadTypes';

export const kindOf = (category: string | null | undefined, key?: string | null): UnitKind =>
  key === 'SPARE_PARTS' || category === 'parts' ? 'parts' : category === '3-wheeler' ? '3w' : 'bike';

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
    upc, typicalCbu, trend: [...months.entries()].sort().map(([label, v]) => ({ label, v })), variants: [...new Set(l.map(w => w.veh).filter(Boolean) as string[])].slice(0, 12),
    states: [...new Set(l.map(w => w.packState))] };
}
export function modelsSummary(ds: Dataset) {
  const by = new Map<string, WO[]>(); ds.workOrders.forEach(w => w.family && by.set(w.family, [...(by.get(w.family) ?? []), w]));
  return [...by.entries()].map(([k, l]) => { const s = stats(ds, k, l); return { ...s, trend: undefined, spark: s.trend.map(t => t.v) }; }).sort((a, b) => b.containers - a.containers);
}
export function modelDetail(ds: Dataset, key: string, page: number) {
  const l = ds.workOrders.filter(w => w.family === key); if (!l.length) return null;
  const rows = l.map(w => gridRow(ds, w)).sort((a, b) => (b.etd ?? '').localeCompare(a.etd ?? ''));
  return { ...stats(ds, key, l), rows: rows.slice((page - 1) * 20, page * 20), total: rows.length, page, pages: Math.max(1, Math.ceil(rows.length / 20)) };
}

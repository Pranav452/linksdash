import type { Dataset, WO, Lane } from './store';
import { TODAY } from './store';
import type { LoadPlan, LoadUnit, UnitKind } from '@/components/bajaj/loadTypes';

export const FILTER_KEYS = ['q', 'tab', 'country', 'pod', 'line', 'plant', 'cargo', 'status', 'model', 'gate', 'from', 'to'] as const;
export type Filters = Partial<Record<(typeof FILTER_KEYS)[number], string>>;
export const parseFilters = (sp: URLSearchParams): Filters => Object.fromEntries(FILTER_KEYS.map(k => [k, sp.get(k) ?? '']).filter(([, v]) => v));
const n = (s: string) => s.toLowerCase().replace(/[\s\-/]/g, '');

export function filterWOs(ds: Dataset, f: Filters): WO[] {
  const q = f.q ? n(f.q) : '';
  return ds.workOrders.filter(w =>
    (!f.tab || w.tab === f.tab) && (!f.country || w.country === f.country) && (!f.pod || w.pod === f.pod) && (!f.line || w.line === f.line) && (!f.plant || w.plant === f.plant) &&
    (!f.cargo || w.cargo === f.cargo) && (!f.status || w.status === f.status) && (!f.model || w.family === f.model) && (!f.gate || w.polGate === f.gate) &&
    (!f.from || (w.etd ?? w.stuffing ?? '') >= f.from) && (!f.to || (w.etd ?? w.stuffing ?? '9') <= f.to) &&
    (!q || n([w.wo, w.booking, w.bl, w.vessel, w.voyage, w.veh, w.model, w.country, w.portRaw, w.po, w.ffJob, w.sb, ...w.containerList.map(c => c.no)].filter(Boolean).join('|')).includes(q)));
}

export const DAY = 86400000;
const dd = (a: string | null, b: string | null) => (a && b ? (Date.parse(b) - Date.parse(a)) / DAY : null);
const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null && Number.isFinite(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const med = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null && Number.isFinite(x)).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };
function group<T>(l: T[], key: (x: T) => string | null | undefined, val: (x: T) => number = () => 1) {
  const m = new Map<string, number>(); l.forEach(x => { const k = key(x) || 'Not provided'; m.set(k, (m.get(k) ?? 0) + val(x)); });
  return [...m.entries()].map(([label, v]) => ({ label, v })).sort((a, b) => b.v - a.v);
}
export const units = (w: WO) => (w.family === 'SPARE_PARTS' || w.packState === 'SP' ? 0 : w.qty ?? 0);
export const ctrs = (w: WO) => w.nContainers ?? w.containerList.length;
const month = (iso: string | null) => (iso ? iso.slice(0, 7) : null);

export function payBucket(s: string | null) {
  if (!s) return 'Not provided';
  const u = s.toUpperCase();
  if (/INV(OICE)?\s*SEN[DT]/.test(u)) return 'Invoice sent to accounts';
  if (/PAID|PAYMENT DONE|CLEAR/.test(u)) return 'Paid';
  if (/PENDING|AWAIT/.test(u)) return 'Pending';
  return 'Other';
}
export function edocBucket(s: string | null) {
  if (!s) return 'Not provided';
  const u = s.toUpperCase();
  if (/INV(OICE)?\s*SEN[DT]/.test(u)) return 'Invoice sent to accounts';
  if (/DONE|OK|COMPLETE|RECEIV|SENT|SUBMIT/.test(u)) return 'Completed';
  if (/PEND/.test(u)) return 'Pending';
  return /\d/.test(u) ? 'Completed (dated)' : 'Other';
}
export const cutoff = (w: WO): 'On time' | 'Late' | 'Unknown' => (!w.gatedIn || !w.gateCutoff ? 'Unknown' : w.gatedIn <= w.gateCutoff ? 'On time' : 'Late');

export function overview(ds: Dataset, l: WO[]) {
  const sum = (f: (w: WO) => number) => l.reduce((s, w) => s + f(w), 0);
  const months = [...new Set(l.map(w => month(w.stuffing)).filter(Boolean) as string[])].sort();
  const trend = months.map(m => ({ label: m, wos: l.filter(w => month(w.stuffing) === m).length, containers: l.filter(w => month(w.stuffing) === m).reduce((s, w) => s + ctrs(w), 0), etd: l.filter(w => month(w.etd) === m).reduce((s, w) => s + ctrs(w), 0) }));
  const co = group(l, cutoff);
  const pct = (f: (w: WO) => boolean, base = l) => (base.length ? (base.filter(f).length / base.length) * 100 : null);
  const late = l.filter(w => cutoff(w) === 'Late').map(w => dd(w.gateCutoff, w.gatedIn));
  return {
    tiles: { wos: l.length, containers: sum(ctrs), teu: sum(w => w.teu), units: sum(units), estT: sum(w => w.estKg ?? 0) / 1000, estCo2T: sum(w => w.co2eKg ?? 0) / 1000,
      inTransit: l.filter(w => w.status === 'In transit').length, arrived: l.filter(w => w.status === 'Arrived').length, countries: new Set(l.map(w => w.country).filter(Boolean)).size, ports: new Set(l.map(w => w.pod).filter(Boolean)).size },
    byCountry: group(l, w => w.country, ctrs).slice(0, 12), byPod: group(l, w => (w.pod ? ds.lanes[w.pod]?.name : w.portRaw), ctrs).slice(0, 12),
    byLine: group(l, w => w.line, ctrs), byPlant: group(l, w => w.plant, ctrs), byCargo: group(l, w => w.cargo, ctrs), byGate: group(l, w => w.polGate, ctrs), byTab: group(l, w => w.tab, ctrs),
    byModel: group(l, w => w.model, units).filter(x => x.v > 0).slice(0, 12), byStatus: group(l, w => w.status),
    trend,
    cutoff: { parts: co, onTimePct: (() => { const k = l.filter(w => cutoff(w) !== 'Unknown'); return pct(w => cutoff(w) === 'On time', k); })(), avgLateDays: avg(late) },
    docs: { vgm: pct(w => !!w.vgm), si: pct(w => !!w.si), bl: pct(w => !!w.bl), blDate: pct(w => !!w.blDate), courier: pct(w => !!w.courier), sb: pct(w => !!w.sb), edoc: group(l, w => edocBucket(w.edoc)) },
    pay: group(l, w => payBucket(w.payStatus)),
    tat: [
      { label: 'Pick-up → reported NSA', v: avg(l.map(w => dd(w.pickup, w.reported))), med: med(l.map(w => dd(w.pickup, w.reported))) },
      { label: 'Reported → gated in', v: avg(l.map(w => dd(w.reported, w.gatedIn))), med: med(l.map(w => dd(w.reported, w.gatedIn))) },
      { label: 'Gated in → on board (SOB)', v: avg(l.map(w => dd(w.gatedIn, w.sob))), med: med(l.map(w => dd(w.gatedIn, w.sob))) },
      { label: 'Pick-up → on board (total)', v: avg(l.map(w => dd(w.pickup, w.sob))), med: med(l.map(w => dd(w.pickup, w.sob))) },
    ],
    provenance: { etaLive: l.filter(w => w.prov.eta?.source === 'carrier-live').length, etaSheet: l.filter(w => w.prov.eta?.source === 'sheet').length, etaEst: l.filter(w => w.prov.eta?.source === 'estimated').length, statusLive: l.filter(w => w.prov.status?.source === 'carrier-live').length },
  };
}

export function gridRow(ds: Dataset, w: WO) {
  return { wo: w.wo, tab: w.tab, model: w.model, family: w.family, category: w.category, veh: w.veh, qty: w.qty, cont: ctrs(w), ctype: w.ctype, cargo: w.cargo, country: w.country, pod: w.pod, podName: w.pod ? ds.lanes[w.pod]?.name : w.portRaw,
    line: w.line, vessel: w.vessel, voyage: w.voyage, plant: w.plant, gate: w.polGate, stuffing: w.stuffing, etd: w.etd, eta: w.eta, etaSrc: w.prov.eta?.source ?? null, etaMethod: w.prov.eta?.method ?? null, status: w.status, statusEst: w.statusEst, haz: w.haz, cutoff: cutoff(w) };
}

/** lane route as [lat, lon] for the SVG route map */
export const laneRoute = (lane: Lane) => lane.wp;
export function progressOf(w: WO) {
  if (!w.atd || !w.eta) return w.status === 'Arrived' ? 1 : 0;
  if (w.status === 'Arrived') return 1;
  const a = Date.parse(w.atd), e = Date.parse(w.eta), t = Date.parse(TODAY);
  return Math.max(0, Math.min(0.985, (t - a) / Math.max(DAY, e - a)));
}

// ---------- container load plan (estimated) ----------
const KIND = (w: WO): UnitKind => w.packState === 'SP' || w.family === 'SPARE_PARTS' || w.variant ? 'parts' : w.packState === 'CKD' || w.packState === 'PLP' ? 'crate' : w.category === '3-wheeler' ? '3w' : 'bike';
function fit(L: number, W: number, H: number, d: [number, number, number], count: number, allowStand: boolean) {
  const orients: [number, number, number][] = [[d[0], d[1], d[2]], [d[1], d[0], d[2]]];
  if (allowStand) orients.push([d[2], d[1], d[0]], [d[0], d[2], d[1]], [d[2], d[0], d[1]], [d[1], d[2], d[0]]);
  let best: { o: [number, number, number]; nx: number; ny: number; nz: number } | null = null;
  for (const o of orients) { const nx = Math.floor(L / o[0]), ny = Math.floor(W / o[1]), nz = Math.floor(H / o[2]); const cap = nx * ny * nz; if (cap >= count && (!best || o[2] < best.o[2] || cap < best.nx * best.ny * best.nz)) best = { o, nx, ny, nz }; }
  return best;
}
export function loadPlan(ds: Dataset, w: WO, idx = 0): LoadPlan | null {
  const nC = ctrs(w); if (!nC || w.ctype === 'LCL') return null;
  const box = (w.ctype && ds.boxes[w.ctype] ? w.ctype : '40HC') as LoadPlan['box'];
  const B = ds.boxes[box]; const [L, W, H] = B.inner;
  const kind = KIND(w); const fam = w.family ? ds.families[w.family] : null;
  const cargoKg = (w.estKg ?? 0) / nC;
  let count: number, dims: [number, number, number], ukg: number;
  if (kind === 'parts' && (w.packState === 'SP' || !w.qty)) { dims = [1200, 1000, 1100]; count = Math.max(1, Math.floor((L / 1200) * Math.floor(W / 1000) * 2 * 0.85)); ukg = cargoKg / count; }
  else {
    const per = Math.max(1, Math.ceil((w.qty ?? 0) / nC));
    const ucbm = w.unitCbm ?? 0.5; ukg = w.unitKg ?? cargoKg / per;
    if (kind === 'bike' || kind === '3w') {
      dims = fam ? (fam.crate.slice() as [number, number, number]) : [2000, 800, 1100]; count = per;
      if (kind === '3w' && w.packState === 'SKD') { const k = Math.cbrt(ucbm / (dims[0] * dims[1] * dims[2] / 1e9)); dims = dims.map(x => Math.round(x * k)) as [number, number, number]; }
    } else {
      // kits/parts nested in multi-unit cases: draw cases of ~k units, sized to the packed volume
      const k = Math.max(1, Math.round(1.1 / Math.max(0.02, ucbm))); count = Math.ceil(per / k); const v = (ucbm * k * 1e9) ** (1 / 3);
      dims = [Math.round(v * 1.25), Math.round(v * 0.95), Math.round(v * 0.85)]; ukg = ukg * k;
    }
  }
  let f = fit(L, W, H, dims, count, kind !== 'bike'), scale = 1;
  while (!f && scale > 0.4) { scale *= 0.96; f = fit(L, W, H, dims.map(x => Math.round(x * scale)) as [number, number, number], count, kind !== 'bike'); }
  if (!f) return null;
  const nested = scale < 1;
  const units: LoadUnit[] = []; const [ol, ow, oh] = f.o;
  const xs = (L - f.nx * ol) / 2, ys = (W - f.ny * ow) / 2;
  for (let i = 0; i < count; i++) {
    const layer = Math.floor(i / (f.nx * f.ny)), r = i % (f.nx * f.ny), ix = Math.floor(r / f.ny), iy = r % f.ny;
    units.push({ id: i, model: w.model ?? w.veh ?? 'Cargo', kind, x: Math.round(xs + ix * ol), y: Math.round(ys + iy * ow), z: layer * oh, l: ol, w: ow, h: oh, kg: Math.round(ukg) });
  }
  const used = units.reduce((s, u) => s + u.l * u.w * u.h, 0) / (L * W * H);
  const cargo = units.reduce((s, u) => s + u.kg, 0);
  const c = w.containerList[idx];
  return { box, inner: { l: L, w: W, h: H }, payloadKg: B.payload, tareKg: B.tare, units, volUtil: Math.min(1, w.volUtil ?? used), wtUtil: Math.min(1, cargo / B.payload), cargoKg: Math.round(cargo), grossKg: Math.round(cargo + B.tare),
    haz: !!w.haz, containerNo: c?.no ?? 'Not provided', checkOk: !!c?.valid,
    note: `Estimated layout: ${count} ${kind === 'crate' ? 'kit cases' : kind === 'parts' ? 'cases' : 'units'} per container from ${w.estMethod ?? 'per-model packed dimensions'}${nested ? '; units are nested in practice, drawn as equivalent-volume blocks' : ''}.` };
}

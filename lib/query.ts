import { shipments, Shipment, NOW, PORTS, laneOf } from './data';
import { ataOf } from './erp';

export const DAY = 86400000;
/** Global filter bar — drives every page server-side. Dates are YYYY-MM-DD on ETD. */
export interface GF { mode: string; client: string; group: string; office: string; from: string; to: string }
export const DEFAULT_FROM = new Date(NOW.getTime() - 90 * DAY).toISOString().slice(0, 10);
export const DEFAULT_TO = NOW.toISOString().slice(0, 10);
export function parseGF(sp: URLSearchParams): GF {
  return { mode: sp.get('mode') ?? '', client: sp.get('client') ?? '', group: sp.get('group') ?? '', office: sp.get('office') ?? '', from: sp.get('from') || DEFAULT_FROM, to: sp.get('to') || DEFAULT_TO };
}
const base = (f: GF, s: Shipment) => (!f.mode || s.mode === f.mode) && (!f.client || s.client === f.client) && (!f.group || s.clientGroup === f.group) && (!f.office || s.office === f.office);
const span = (f: GF) => { const a = Date.parse(f.from), b = Date.parse(f.to) + DAY; return { a, b, len: b - a }; };
/** shipments whose ETD falls in the window */
export function inPeriod(f: GF, shift = 0) {
  const { a, b } = span(f);
  return shipments().filter(s => { const t = Date.parse(s.etd); return t >= a - shift && t < b - shift && base(f, s); });
}
export const current = (f: GF) => inPeriod(f);
export const previous = (f: GF) => inPeriod(f, span(f).len);
export const prevYear = (f: GF) => inPeriod(f, 365 * DAY);
export const scoped = (f: GF) => shipments().filter(s => base(f, s));
export const periodLabel = (f: GF) => `${f.from} → ${f.to}`;

// ---------- grid query (shipments) ----------
export interface GridQ { q: string; status: string; lane: string; carrier: string; sort: string; dir: 'asc' | 'desc'; page: number; flag: string }
export function parseGrid(sp: URLSearchParams): GridQ {
  return { q: sp.get('q') ?? '', status: sp.get('status') ?? '', lane: sp.get('lane') ?? '', carrier: sp.get('carrier') ?? '', sort: sp.get('sort') ?? 'etd', dir: sp.get('dir') === 'asc' ? 'asc' : 'desc', page: Math.max(1, Number(sp.get('page')) || 1), flag: sp.get('flag') ?? '' };
}
const norm = (s: string) => s.toLowerCase().replace(/[\s-]/g, '');
export function gridRows(f: GF, g: GridQ, list?: Shipment[]) {
  const q = norm(g.q);
  let l = (list ?? current(f)).filter(s => {
    if (g.status && s.status !== g.status) return false;
    if (g.lane && laneOf(s) !== g.lane) return false;
    if (g.carrier && s.carrier !== g.carrier) return false;
    if (g.flag === 'late' && !isLate(s)) return false;
    if (g.flag === 'rolled' && !s.rolled) return false;
    if (g.flag === 'ts' && !s.hub) return false;
    if (g.flag === 'nodata' && !s.ataMissing) return false;
    if (q && !norm([s.job, s.client, s.consignee, s.carrier, s.vessel, s.ref, s.mbl, s.hbl, s.orderNo, s.origin, s.dest, PORTS[s.origin].name, PORTS[s.dest].name, ...s.containers.map(c => c.no)].join('|')).includes(q)) return false;
    return true;
  });
  const key = SORTS[g.sort] ?? SORTS.etd, d = g.dir === 'asc' ? 1 : -1;
  l = [...l].sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * d; });
  return l;
}
const SORTS: Record<string, (s: Shipment) => string | number> = {
  job: s => s.job, client: s => s.client, lane: s => laneOf(s), mode: s => s.mode, carrier: s => s.carrier, etd: s => s.etd, eta: s => s.eta, atd: s => s.atd ?? '', ata: s => ataOf(s) ?? '',
  teu: s => s.teu, weight: s => s.weightKg, volume: s => s.volumeCbm, status: s => s.status, revenue: s => s.revenue, margin: s => s.revenue - s.cost, co2: s => s.co2eKg, office: s => s.office,
  transit: s => transitDays(s) ?? -1, delay: s => delayDays(s) ?? -99, mbl: s => s.mbl, hbl: s => s.hbl, consignee: s => s.consignee, incoterm: s => s.incoterm,
};
export function gridRow(s: Shipment) {
  return {
    job: s.job, mbl: s.mbl, hbl: s.hbl, ref: s.ref, client: s.client, clientCode: s.clientCode, group: s.clientGroup, consignee: s.consignee, shipper: s.shipper, lane: laneOf(s), pol: s.origin, pod: s.dest, hub: s.hub,
    mode: s.mode, load: s.load, carrier: s.carrier, vessel: `${s.vessel} ${s.voyage}`.trim(), etd: s.etd, atd: s.atd, eta: s.eta, ata: ataOf(s), status: s.status, teu: s.teu, containers: s.containers.length,
    size: s.containers[0]?.type ?? '', weight: s.weightKg, volume: s.volumeCbm, incoterm: s.incoterm, office: s.office, revenue: s.revenue, margin: s.revenue - s.cost, co2: s.co2eKg,
    transit: transitDays(s), delay: delayDays(s), rolled: s.rolled, ataMissing: s.ataMissing, etaChanged: s.etaOriginal !== s.eta,
  };
}

// ---------- shared metrics ----------
export const transitDays = (s: Shipment) => { const a = ataOf(s); return s.atd && a ? (Date.parse(a) - Date.parse(s.atd)) / DAY : null; };
export const delayDays = (s: Shipment) => { const a = ataOf(s); return a ? (Date.parse(a) - Date.parse(s.eta)) / DAY : null; };
export const isLate = (s: Shipment) => { const d = delayDays(s); return d != null ? d > 1 : s.status !== 'Delivered' && Date.parse(s.eta) < NOW.getTime() - DAY; };
export const onTimePct = (l: Shipment[]) => { const a = l.filter(s => delayDays(s) != null); return a.length ? (100 * a.filter(s => delayDays(s)! <= 1).length) / a.length : null; };

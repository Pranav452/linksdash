import { shipments, Shipment, NOW, PORTS, laneOf, Mode } from './data';

const DAY = 86400000;
export type Range = '30d' | '90d' | '12m' | 'all';
export const RANGE_DAYS: Record<Range, number> = { '30d': 30, '90d': 90, '12m': 365, all: 9999 };
export const parseRange = (v: string | null): Range => (v && v in RANGE_DAYS ? (v as Range) : '90d');

export interface Filters { q?: string; mode?: string; status?: string; client?: string; eta30?: boolean; range?: Range; lane?: string }
export function parseFilters(sp: URLSearchParams): Filters {
  return { q: sp.get('q') ?? '', mode: sp.get('mode') ?? '', status: sp.get('status') ?? '', client: sp.get('client') ?? '', eta30: sp.get('eta30') === '1', range: parseRange(sp.get('range')), lane: sp.get('lane') ?? '' };
}
const norm = (s: string) => s.toLowerCase().replace(/[\s-]/g, '');

export function filter(f: Filters, list = shipments()) {
  const q = f.q ? norm(f.q) : '';
  const now = NOW.getTime();
  const since = f.range && f.range !== 'all' ? now - RANGE_DAYS[f.range] * DAY : -Infinity;
  return list.filter(s => {
    if (Date.parse(s.etd) < since && s.status === 'Delivered') return false;
    if (f.mode && s.mode !== f.mode) return false;
    if (f.status && s.status !== f.status) return false;
    if (f.client && s.client !== f.client) return false;
    if (f.lane && laneOf(s) !== f.lane) return false;
    if (f.eta30) { const e = Date.parse(s.eta); if (s.status === 'Delivered' || e < now - DAY || e > now + 30 * DAY) return false; }
    if (q) {
      const hay = norm([s.job, s.client, s.consignee, s.carrier, s.vessel, s.ref, s.origin, s.dest, s.hub ?? '', PORTS[s.origin].name, PORTS[s.dest].name, ...s.containers.map(c => c.no)].join('|'));
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export const row = (s: Shipment) => ({ job: s.job, client: s.client, lane: laneOf(s), mode: s.mode, status: s.status, carrier: s.carrier, etd: s.etd, eta: s.eta, teu: s.teu, ref: s.ref });

// ---------- helpers ----------
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const avg = (a: number[]) => (a.length ? sum(a) / a.length : 0);
const median = (a: number[]) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / DAY;
const r1 = (v: number) => Math.round(v * 10) / 10;

/** shipments departing within the window [now - n days, now] and the equal window before it */
function windows(range: Range) {
  const now = NOW.getTime(), n = Math.min(RANGE_DAYS[range], 270) * DAY; // 'all' compares last 9 months vs prior 9
  const all = shipments();
  const inW = (s: Shipment, a: number, b: number) => { const t = Date.parse(s.etd); return t >= a && t < b; };
  const cur = range === 'all' ? all.filter(s => Date.parse(s.etd) < now) : all.filter(s => inW(s, now - n, now));
  const prev = all.filter(s => inW(s, now - 2 * n, now - n));
  return { cur, prev, now };
}
const arrived = (l: Shipment[]) => l.filter(s => s.ata && s.atd);
const onTime = (l: Shipment[]) => { const a = arrived(l); return a.length ? (100 * a.filter(s => Date.parse(s.ata!) <= Date.parse(s.eta) + DAY).length) / a.length : 0; };
const transit = (s: Shipment) => days(s.atd!, s.ata!);
const lateDep = (l: Shipment[]) => { const d = l.filter(s => s.atd); return d.length ? (100 * d.filter(s => Date.parse(s.atd!) > Date.parse(s.etd) + 3600000).length) / d.length : 0; };
const dwell = (l: Shipment[]) => avg(arrived(l).map(s => { const del = s.events.find(e => e.label === 'Delivered'); return del ? days(s.ata!, del.date) - (s.mode === 'Sea' ? 0.7 : 0.4) : 0; }));
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);

function months(n = 12) {
  const out: { key: string; label: string }[] = [];
  const d = new Date(Date.UTC(NOW.getUTCFullYear(), NOW.getUTCMonth(), 1));
  for (let i = n - 1; i >= 0; i--) { const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1)); out.push({ key: m.toISOString().slice(0, 7), label: m.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }) }); }
  return out;
}

// ---------- page stats ----------
export function stats(kind: string, range: Range) {
  const { cur, prev } = windows(range);
  switch (kind) {
    case 'performance': {
      const ms = months(12), all = shipments();
      const teuBy = ms.map(m => ({ ...m, teu: sum(all.filter(s => s.etd.startsWith(m.key)).map(s => s.teu)), n: all.filter(s => s.etd.startsWith(m.key)).length }));
      const modes: Mode[] = ['Sea', 'Air', 'Road'];
      return {
        tiles: {
          shipments: { v: cur.length, d: pct(cur.length, prev.length) },
          teu: { v: sum(cur.map(s => s.teu)), d: pct(sum(cur.map(s => s.teu)), sum(prev.map(s => s.teu))) },
          onTime: { v: onTime(cur), d: onTime(cur) - onTime(prev) },
          transit: { v: avg(arrived(cur).map(transit)), d: avg(arrived(cur).map(transit)) - avg(arrived(prev).map(transit)) },
        },
        monthly: teuBy,
        modes: modes.map(m => ({ name: m, n: cur.filter(s => s.mode === m).length })),
        total: cur.length,
      };
    }
    case 'transit': {
      const sea = arrived(cur).filter(s => s.mode === 'Sea'), t = sea.map(transit);
      const bins = Array.from({ length: 14 }, (_, i) => ({ from: i * 3 + 6, n: 0 }));
      t.forEach(v => { const i = Math.min(13, Math.max(0, Math.floor((v - 6) / 3))); bins[i].n++; });
      const p90 = [...t].sort((a, b) => a - b)[Math.floor(t.length * 0.9)] ?? 0;
      const laneCount: Record<string, number> = {};
      arrived(cur).forEach(s => { const l = laneOf(s); laneCount[l] = (laneCount[l] ?? 0) + 1; });
      const top = Object.entries(laneCount).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([l]) => l);
      const lanes = top.map(l => {
        const c = arrived(cur).filter(s => laneOf(s) === l), p = arrived(prev).filter(s => laneOf(s) === l);
        return { lane: l, mode: c[0].mode, days: r1(avg(c.map(transit))), delta: p.length ? r1(avg(c.map(transit)) - avg(p.map(transit))) : 0, n: c.length };
      });
      const late = cur.filter(s => s.atd && Date.parse(s.atd) > Date.parse(s.etd) + 3600000).sort((a, b) => b.atd!.localeCompare(a.atd!)).slice(0, 8)
        .map(s => ({ job: s.job, lane: laneOf(s), carrier: s.carrier, etd: s.etd, atd: s.atd, slip: r1(days(s.etd, s.atd!)) }));
      return {
        tiles: { median: { v: median(t) }, onTime: { v: onTime(cur), d: onTime(cur) - onTime(prev) }, late: { v: lateDep(cur), d: lateDep(cur) - lateDep(prev) }, dwell: { v: dwell(cur), d: dwell(cur) - dwell(prev) } },
        bins, median: median(t), p90, lanes, late, n: t.length,
      };
    }
    case 'transshipment': {
      const sea = cur.filter(s => s.mode === 'Sea'), ts = sea.filter(s => s.hub), di = sea.filter(s => !s.hub);
      const hubs: Record<string, number> = {}; ts.forEach(s => { hubs[s.hub!] = (hubs[s.hub!] ?? 0) + 1; });
      const ad = avg(arrived(di).map(transit)), at = avg(arrived(ts).map(transit));
      // like-for-like: lanes served both ways
      return {
        direct: di.length, trans: ts.length,
        hubs: Object.entries(hubs).sort((a, b) => b[1] - a[1]).map(([code, n]) => ({ code, name: PORTS[code].name, n })),
        avgDirect: r1(ad), avgHub: r1(at), added: r1(at - ad),
      };
    }
    case 'financials': {
      const rev = sum(cur.map(s => s.revenue)), cost = sum(cur.map(s => s.cost)), prevRev = sum(prev.map(s => s.revenue)), prevCost = sum(prev.map(s => s.cost));
      const mg = rev ? ((rev - cost) / rev) * 100 : 0, pmg = prevRev ? ((prevRev - prevCost) / prevRev) * 100 : 0;
      const ms = months(12), all = shipments();
      const monthly = ms.map(m => { const l = all.filter(s => s.etd.startsWith(m.key)); return { ...m, rev: Math.round(sum(l.map(s => s.revenue)) / 1000), cost: Math.round(sum(l.map(s => s.cost)) / 1000) }; });
      const clients = [...new Set(cur.map(s => s.client))].map(c => { const l = cur.filter(s => s.client === c), rv = sum(l.map(s => s.revenue)); return { client: c, margin: r1(rv ? ((rv - sum(l.map(s => s.cost))) / rv) * 100 : 0), revenue: rv }; }).sort((a, b) => b.margin - a.margin);
      return {
        tiles: { revenue: { v: rev, d: pct(rev, prevRev) }, cost: { v: cost, d: pct(cost, prevCost) }, margin: { v: mg, d: mg - pmg }, per: { v: cur.length ? (rev - cost) / cur.length : 0, d: (cur.length ? (rev - cost) / cur.length : 0) - (prev.length ? (prevRev - prevCost) / prev.length : 0) } },
        monthly, clients,
      };
    }
    case 'sustainability': {
      const t = sum(cur.map(s => s.co2eKg)) / 1000, pt = sum(prev.map(s => s.co2eKg)) / 1000;
      const tkm = sum(cur.map(s => (s.weightKg / 1000) * s.distanceKm));
      const ms = months(6), all = shipments();
      const byMode = ms.map(m => { const l = all.filter(s => s.etd.startsWith(m.key)); return { ...m, Sea: sum(l.filter(s => s.mode === 'Sea').map(s => s.co2eKg)) / 1000, Air: sum(l.filter(s => s.mode === 'Air').map(s => s.co2eKg)) / 1000, Road: sum(l.filter(s => s.mode === 'Road').map(s => s.co2eKg)) / 1000 }; });
      const lanes: Record<string, number> = {}; cur.forEach(s => { const l = laneOf(s) + (s.mode === 'Air' ? ' (air)' : ''); lanes[l] = (lanes[l] ?? 0) + s.co2eKg / 1000; });
      return {
        total: t, prev: pt, delta: pct(t, pt), target: Math.round((pt * 1.1) / 50) * 50 || 100, intensity: tkm ? (t * 1e6) / tkm : 0,
        byMode, lanes: Object.entries(lanes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([lane, v]) => ({ lane, t: Math.round(v) })),
      };
    }
    case 'fleet': {
      const sea = cur.filter(s => s.mode === 'Sea'), teu = sum(sea.map(s => s.teu)) || 1;
      const by: Record<string, number> = {}; sea.forEach(s => { by[s.carrier] = (by[s.carrier] ?? 0) + s.teu; });
      const sorted = Object.entries(by).sort((a, b) => b[1] - a[1]);
      const top = sorted.slice(0, 6).map(([name, v]) => ({ name, pct: Math.round((100 * v) / teu), teu: v }));
      const others = sum(sorted.slice(6).map(x => x[1]));
      const boxes = sea.flatMap(s => s.containers.map(c => ({ ...c, cbm: s.volumeCbm / s.containers.length })));
      const types: Record<string, number> = { "20' GP": 0, "40' GP": 0, "40' HC": 0, Reefer: 0 }; boxes.forEach(b => { types[b.type]++; });
      const cap = (t: string) => (t === "20' GP" ? 33 : t === "40' HC" ? 76 : 67);
      const util = avg(boxes.map(b => Math.min(1, b.cbm / cap(b.type)))) * 100;
      return {
        carriers: [...top, { name: 'Others', pct: Math.round((100 * others) / teu), teu: others }],
        types: Object.entries(types).map(([name, n]) => ({ name, n })), util,
        avgKg: avg(boxes.map(b => b.weightKg)), avgCbm: avg(boxes.map(b => b.cbm)), light: boxes.length ? (100 * boxes.filter(b => b.weightKg < 8000).length) / boxes.length : 0,
      };
    }
  }
  return null;
}

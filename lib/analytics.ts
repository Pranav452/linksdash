import { Shipment, PORTS, NOW, laneOf, CO2_FACTOR } from './data';
import { ataOf, invoiceOf, chargesOf } from './erp';
import { GF, current, previous, prevYear, scoped, transitDays, delayDays, onTimePct, isLate, DAY } from './query';

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const avg = (a: number[]) => (a.length ? sum(a) / a.length : null);
const r1 = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);
const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : null);
const med = (a: number[]) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
function group<T>(l: Shipment[], k: (s: Shipment) => string, f: (g: Shipment[], key: string) => T) { const m = new Map<string, Shipment[]>(); l.forEach(s => { const x = k(s); m.set(x, [...(m.get(x) ?? []), s]); }); return [...m.entries()].map(([key, g]) => f(g, key)); }
const days = (a: string | null, b: string | null) => (a && b ? (Date.parse(b) - Date.parse(a)) / DAY : null);
const nn = (a: (number | null)[]) => a.filter((x): x is number => x != null);

function months(f: GF, n = 12) {
  const end = new Date(f.to), out: { key: string; label: string }[] = [];
  for (let i = n - 1; i >= 0; i--) { const m = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1)); out.push({ key: m.toISOString().slice(0, 7), label: m.toLocaleString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }) }); }
  return out;
}
const kpi = (cur: number, prev: number, py: number) => ({ v: cur, vsPrev: pct(cur, prev), vsPY: pct(cur, py) });
const teu = (l: Shipment[]) => sum(l.map(s => s.teu));
const tons = (l: Shipment[]) => sum(l.map(s => s.weightKg)) / 1000;
const legs = (l: Shipment[]) => ({
  pickupToDeparture: r1(avg(nn(l.map(s => days(s.pickup, s.atd))))),
  departureToArrival: r1(avg(nn(l.map(transitDays)))),
  arrivalToDelivery: r1(avg(nn(l.map(s => days(ataOf(s), s.lastDelivery))))),
  pickupToArrival: r1(avg(nn(l.map(s => days(s.pickup, ataOf(s)))))),
  pickupToDelivery: r1(avg(nn(l.map(s => days(s.pickup, s.lastDelivery))))),
  departureToDelivery: r1(avg(nn(l.map(s => days(s.atd, s.lastDelivery))))),
});
const statusOrder = ['Booked', 'In transit', 'Customs', 'Delivered'];
const BUCKETS: [string, (d: number) => boolean][] = [['Early (> 1 d)', d => d < -1], ['On time (±1 d)', d => d >= -1 && d <= 1], ['1–3 d late', d => d > 1 && d <= 3], ['3–5 d late', d => d > 3 && d <= 5], ['5–10 d late', d => d > 5 && d <= 10], ['> 10 d late', d => d > 10]];
const weekOf = (iso: string) => Math.min(5, Math.ceil(new Date(iso).getUTCDate() / 7));

export function analytics(kind: string, f: GF) {
  const cur = current(f), prev = previous(f), py = prevYear(f), all = scoped(f), ms = months(f);
  const monthly = (fn: (l: Shipment[]) => Record<string, number | null>) => ms.map(m => ({ label: m.label, key: m.key, ...fn(all.filter(s => s.etd.startsWith(m.key))) }));
  const arrived = cur.filter(s => transitDays(s) != null);

  switch (kind) {
    case 'overview': {
      const byStatus = statusOrder.map(st => ({ name: st, n: cur.filter(s => s.status === st).length, teu: teu(cur.filter(s => s.status === st)) }));
      const origins = group(cur, s => s.origin, (g, k) => ({ code: k, name: PORTS[k].name, Sea: teu(g.filter(s => s.mode === 'Sea')), Air: r1(tons(g.filter(s => s.mode === 'Air'))), Road: r1(tons(g.filter(s => s.mode === 'Road'))), tons: r1(tons(g)), n: g.length })).sort((a, b) => b.n - a.n);
      const lanes = group(cur, laneOf, (g, k) => ({ lane: k, mode: g[0].mode, n: g.length, teu: teu(g), tons: r1(tons(g)), transit: r1(avg(nn(g.map(transitDays)))), onTime: r1(onTimePct(g)) })).sort((a, b) => b.n - a.n).slice(0, 10);
      const sizes = group(cur.filter(s => s.mode === 'Sea'), s => s.containers[0].type, (g, k) => ({ size: k, n: g.length, containers: sum(g.map(s => s.containers.length)), teu: teu(g), transit: r1(avg(nn(g.map(transitDays)))), onTime: r1(onTimePct(g)), avgKg: Math.round(avg(g.flatMap(s => s.containers.map(c => c.weightKg))) ?? 0) })).sort((a, b) => b.teu - a.teu);
      const wom = [1, 2, 3, 4, 5].map(w => { const g = cur.filter(s => weekOf(s.etd) === w); return { week: `W${w}`, n: g.length, teu: teu(g), transit: r1(avg(nn(g.map(transitDays)))), onTime: r1(onTimePct(g)) }; });
      const clients = group(cur, s => s.client, (g, k) => ({ client: k, group: g[0].clientGroup, n: g.length, teu: teu(g), tons: r1(tons(g)), onTime: r1(onTimePct(g)), transit: r1(avg(nn(g.map(transitDays)))), revenue: sum(g.map(s => s.revenue)), margin: r1(sum(g.map(s => s.revenue - s.cost)) / Math.max(1, sum(g.map(s => s.revenue))) * 100) })).sort((a, b) => b.n - a.n);
      const late = cur.filter(isLate);
      return {
        kpis: {
          shipments: kpi(cur.length, prev.length, py.length), teu: kpi(teu(cur), teu(prev), teu(py)), tons: kpi(tons(cur), tons(prev), tons(py)),
          containers: kpi(sum(cur.map(s => s.containers.length)), sum(prev.map(s => s.containers.length)), sum(py.map(s => s.containers.length))),
          mawbs: kpi(cur.filter(s => s.mode === 'Air').length, prev.filter(s => s.mode === 'Air').length, py.filter(s => s.mode === 'Air').length),
          onTime: { v: onTimePct(cur), vsPrev: (onTimePct(cur) ?? 0) - (onTimePct(prev) ?? 0) },
          transit: { v: avg(nn(cur.map(transitDays))), vsPrev: (avg(nn(cur.map(transitDays))) ?? 0) - (avg(nn(prev.map(transitDays))) ?? 0) },
          cbm: kpi(sum(cur.map(s => s.volumeCbm)), sum(prev.map(s => s.volumeCbm)), sum(py.map(s => s.volumeCbm))),
        },
        snapshot: { inTransit: cur.filter(s => s.status === 'In transit').length, arrivingWeek: all.filter(s => s.status !== 'Delivered' && Date.parse(s.eta) >= NOW.getTime() && Date.parse(s.eta) < NOW.getTime() + 7 * DAY).length, late: late.length, customs: cur.filter(s => s.status === 'Customs').length, rolled: cur.filter(s => s.rolled).length, etaChanged: cur.filter(s => s.etaOriginal !== s.eta).length, ataMissing: cur.filter(s => s.ataMissing).length },
        monthly: monthly(l => ({ n: l.length, teu: teu(l), tons: r1(tons(l)), Sea: l.filter(s => s.mode === 'Sea').length, Air: l.filter(s => s.mode === 'Air').length, Road: l.filter(s => s.mode === 'Road').length })),
        modes: ['Sea', 'Air', 'Road'].map(m => ({ name: m, n: cur.filter(s => s.mode === m).length, teu: teu(cur.filter(s => s.mode === m)), tons: r1(tons(cur.filter(s => s.mode === m))) })),
        status: byStatus, origins, lanes, sizes, wom, clients,
        legs: legs(cur),
        exceptions: late.slice(0, 8).map(s => ({ job: s.job, client: s.client, lane: laneOf(s), eta: s.eta, delay: r1(delayDays(s) ?? (NOW.getTime() - Date.parse(s.eta)) / DAY), status: s.status })),
        n: cur.length,
      };
    }
    case 'transit': {
      const sea = arrived.filter(s => s.mode === 'Sea'), t = sea.map(s => transitDays(s)!);
      const bins = Array.from({ length: 16 }, (_, i) => ({ from: i * 3 + 3, n: 0 }));
      t.forEach(v => { bins[Math.min(15, Math.max(0, Math.floor((v - 3) / 3)))].n++; });
      const ds = nn(cur.map(delayDays));
      const routes = group(arrived, laneOf, (g, k) => { const tt = g.map(s => transitDays(s)!); return { lane: k, mode: g[0].mode, n: g.length, avg: r1(avg(tt)), min: r1(Math.min(...tt)), max: r1(Math.max(...tt)), median: r1(med(tt)), onTime: r1(onTimePct(g)), delay: r1(avg(nn(g.map(delayDays)))), teu: teu(g) }; }).sort((a, b) => b.n - a.n);
      const slow = [...arrived].sort((a, b) => transitDays(b)! - transitDays(a)!).slice(0, 10).map(s => ({ job: s.job, client: s.client, lane: laneOf(s), carrier: s.carrier, transit: r1(transitDays(s)), planned: s.plannedDays, delay: r1(delayDays(s)), hub: s.hub }));
      const lateDep = cur.filter(s => s.atd && Date.parse(s.atd) > Date.parse(s.etd) + 3600000);
      return {
        kpis: { median: med(t), avg: avg(nn(cur.map(transitDays))), onTime: onTimePct(cur), onTimePrev: onTimePct(prev), lateDep: cur.filter(s => s.atd).length ? (100 * lateDep.length) / cur.filter(s => s.atd).length : null, dwell: avg(nn(cur.map(s => days(ataOf(s), s.lastDelivery)))), avgDelay: avg(ds), n: arrived.length },
        legs: legs(cur), legsPrev: legs(prev),
        monthlyLegs: monthly(l => ({ dep2arr: r1(avg(nn(l.map(transitDays)))), dep2del: r1(avg(nn(l.map(s => days(s.atd, s.lastDelivery))))), pick2del: r1(avg(nn(l.map(s => days(s.pickup, s.lastDelivery))))) })),
        monthlyOnTime: monthly(l => ({ onTime: r1(onTimePct(l)), late: l.filter(isLate).length })),
        bins, median: med(t), p90: [...t].sort((a, b) => a - b)[Math.floor(t.length * 0.9)] ?? 0,
        delay: BUCKETS.map(([name, fn]) => ({ name, n: ds.filter(fn).length })),
        routes, slow,
        lateDep: lateDep.sort((a, b) => b.atd!.localeCompare(a.atd!)).slice(0, 12).map(s => ({ job: s.job, lane: laneOf(s), carrier: s.carrier, etd: s.etd, atd: s.atd, slip: r1(days(s.etd, s.atd)), rolled: s.rolled })),
        rolled: cur.filter(s => s.rolled).length,
      };
    }
    case 'liners': {
      const carriers = group(cur, s => s.carrier, (g, k) => { const a = g.filter(s => transitDays(s) != null); return { carrier: k, mode: g[0].mode, n: g.length, teu: teu(g), tons: r1(tons(g)), transit: r1(avg(a.map(s => transitDays(s)!))), onTime: r1(onTimePct(g)), late: g.filter(isLate).length, avgDelay: r1(avg(nn(g.map(delayDays)))), ts: g.filter(s => s.hub).length, rolled: g.filter(s => s.rolled).length, etaChanged: g.filter(s => s.etaOriginal !== s.eta).length }; }).sort((a, b) => b.n - a.n);
      const flights = group(cur.filter(s => s.mode === 'Air'), laneOf, (g, k) => ({ lane: k, n: g.length, tons: r1(tons(g)), carrier: g[0].carrier, transit: r1(avg(nn(g.map(transitDays)))) })).sort((a, b) => b.n - a.n).slice(0, 8);
      return {
        carriers, sea: carriers.filter(c => c.mode === 'Sea'), air: carriers.filter(c => c.mode === 'Air'), road: carriers.filter(c => c.mode === 'Road'), flights,
        monthlyByCarrier: monthly(l => Object.fromEntries(carriers.filter(c => c.mode === 'Sea').slice(0, 5).map(c => [c.carrier, r1(onTimePct(l.filter(s => s.carrier === c.carrier)))]))),
        top5: carriers.filter(c => c.mode === 'Sea').slice(0, 5).map(c => c.carrier),
      };
    }
    case 'transshipment': {
      const sea = cur.filter(s => s.mode === 'Sea'), ts = sea.filter(s => s.hub), di = sea.filter(s => !s.hub);
      const hubs = group(ts, s => s.hub!, (g, k) => ({ code: k, name: PORTS[k].name, n: g.length, teu: teu(g), transit: r1(avg(nn(g.map(transitDays)))), onTime: r1(onTimePct(g)) })).sort((a, b) => b.n - a.n);
      const byCarrier = group(sea, s => s.carrier, (g, k) => ({ carrier: k, direct: g.filter(s => !s.hub).length, ts: g.filter(s => s.hub).length, share: r1((100 * g.filter(s => s.hub).length) / g.length) })).sort((a, b) => b.ts - a.ts);
      const lanes = group(sea, laneOf, (g, k) => { const d = g.filter(s => !s.hub), t = g.filter(s => s.hub); return { lane: k, direct: d.length, ts: t.length, avgDirect: r1(avg(nn(d.map(transitDays)))), avgTs: r1(avg(nn(t.map(transitDays)))), hubs: [...new Set(t.map(s => s.hub))].join(', ') }; }).filter(l => l.ts > 0).sort((a, b) => b.ts - a.ts);
      const ad = avg(nn(di.map(transitDays))) ?? 0, at = avg(nn(ts.map(transitDays))) ?? 0;
      return { direct: di.length, trans: ts.length, avgDirect: r1(ad), avgHub: r1(at), added: r1(at - ad), onTimeDirect: r1(onTimePct(di)), onTimeTs: r1(onTimePct(ts)), hubs, byCarrier, lanes,
        monthly: monthly(l => ({ direct: l.filter(s => s.mode === 'Sea' && !s.hub).length, ts: l.filter(s => s.hub).length })) };
    }
    case 'financials': {
      const R = (l: Shipment[]) => sum(l.map(s => s.revenue)), C = (l: Shipment[]) => sum(l.map(s => s.cost));
      const mg = (l: Shipment[]) => (R(l) ? ((R(l) - C(l)) / R(l)) * 100 : null);
      const charges = new Map<string, { sell: number; buy: number }>();
      cur.forEach(s => chargesOf(s).forEach(c => { const x = charges.get(c.name) ?? { sell: 0, buy: 0 }; x.sell += c.sell; x.buy += c.buy; charges.set(c.name, x); }));
      const invs = cur.map(s => ({ s, i: invoiceOf(s) })).filter(x => x.i);
      const open = invs.filter(x => !x.i!.paid);
      const aging = [['Not due', (d: number) => d === 0], ['1–30 d', (d: number) => d > 0 && d <= 30], ['31–60 d', (d: number) => d > 30 && d <= 60], ['> 60 d', (d: number) => d > 60]] as const;
      return {
        kpis: { revenue: kpi(R(cur), R(prev), R(py)), cost: kpi(C(cur), C(prev), C(py)), profit: kpi(R(cur) - C(cur), R(prev) - C(prev), R(py) - C(py)), margin: { v: mg(cur), vsPrev: (mg(cur) ?? 0) - (mg(prev) ?? 0) }, perShipment: kpi(cur.length ? (R(cur) - C(cur)) / cur.length : 0, prev.length ? (R(prev) - C(prev)) / prev.length : 0, py.length ? (R(py) - C(py)) / py.length : 0), openAR: { v: sum(open.map(x => x.i!.amount)), n: open.length } },
        monthly: monthly(l => ({ rev: Math.round(R(l) / 1000), cost: Math.round(C(l) / 1000), margin: r1(mg(l)) })),
        clients: group(cur, s => s.client, (g, k) => ({ client: k, group: g[0].clientGroup, n: g.length, revenue: R(g), cost: C(g), profit: R(g) - C(g), margin: r1(mg(g)), perShipment: Math.round((R(g) - C(g)) / g.length) })).sort((a, b) => b.revenue - a.revenue),
        modes: group(cur, s => s.mode, (g, k) => ({ mode: k, revenue: R(g), profit: R(g) - C(g), margin: r1(mg(g)), n: g.length })),
        lanes: group(cur, laneOf, (g, k) => ({ lane: k, n: g.length, revenue: R(g), profit: R(g) - C(g), margin: r1(mg(g)), perTeu: teu(g) ? Math.round(R(g) / teu(g)) : null })).sort((a, b) => b.revenue - a.revenue).slice(0, 12),
        offices: group(cur, s => s.office, (g, k) => ({ office: k, revenue: R(g), profit: R(g) - C(g), margin: r1(mg(g)), n: g.length })).sort((a, b) => b.revenue - a.revenue),
        charges: [...charges.entries()].map(([name, v]) => ({ name, sell: v.sell, buy: v.buy, margin: v.sell - v.buy })).sort((a, b) => b.sell - a.sell),
        aging: aging.map(([name, fn]) => { const g = open.filter(x => fn(x.i!.overdueDays)); return { name, amount: sum(g.map(x => x.i!.amount)), n: g.length }; }),
        lowMargin: cur.filter(s => s.revenue && (s.revenue - s.cost) / s.revenue < 0.08).slice(0, 8).map(s => ({ job: s.job, client: s.client, lane: laneOf(s), revenue: s.revenue, margin: r1(((s.revenue - s.cost) / s.revenue) * 100) })),
      };
    }
    case 'sustainability': {
      const t = (l: Shipment[]) => sum(l.map(s => s.co2eKg)) / 1000;
      const tkm = sum(cur.map(s => (s.weightKg / 1000) * s.distanceKm));
      const top = [...cur].sort((a, b) => b.co2eKg - a.co2eKg).slice(0, 10);
      const seaAlt = (s: Shipment) => (s.mode === 'Air' ? (s.weightKg / 1000) * s.distanceKm * 1.25 * CO2_FACTOR.Sea / 1e6 : 0);
      return {
        kpis: { total: kpi(t(cur), t(prev), t(py)), perShipment: cur.length ? (t(cur) * 1000) / cur.length : 0, intensity: tkm ? (t(cur) * 1e6) / tkm : 0, airShare: t(cur) ? (100 * t(cur.filter(s => s.mode === 'Air'))) / t(cur) : 0, tkm, target: Math.round((t(prev) * 1.05) / 10) * 10 || 50 },
        summary: ['Sea', 'Air', 'Road'].map(m => { const g = cur.filter(s => s.mode === m); return { mode: m, n: g.length, t: r1(t(g)), perShipment: g.length ? Math.round((t(g) * 1000) / g.length) : 0, tkm: Math.round(sum(g.map(s => (s.weightKg / 1000) * s.distanceKm))) }; }),
        monthly: monthly(l => ({ Sea: r1(t(l.filter(s => s.mode === 'Sea'))), Air: r1(t(l.filter(s => s.mode === 'Air'))), Road: r1(t(l.filter(s => s.mode === 'Road'))) })),
        origins: group(cur, s => s.origin, (g, k) => ({ code: k, name: PORTS[k].name, t: r1(t(g)), n: g.length })).sort((a, b) => (b.t ?? 0) - (a.t ?? 0)),
        routes: group(cur, s => laneOf(s) + (s.mode === 'Air' ? ' (air)' : ''), (g, k) => ({ lane: k, t: r1(t(g)), n: g.length, perShipment: Math.round((t(g) * 1000) / g.length) })).sort((a, b) => (b.t ?? 0) - (a.t ?? 0)).slice(0, 10),
        clients: group(cur, s => s.client, (g, k) => ({ client: k, t: r1(t(g)), n: g.length, air: r1(t(g.filter(s => s.mode === 'Air'))) })).sort((a, b) => (b.t ?? 0) - (a.t ?? 0)),
        status: statusOrder.map(st => ({ name: st, t: r1(t(cur.filter(s => s.status === st))) })),
        top: top.map(s => ({ job: s.job, orderNo: s.orderNo, client: s.client, lane: laneOf(s), mode: s.mode, weight: s.weightKg, co2: s.co2eKg })),
        shift: { airT: r1(t(cur.filter(s => s.mode === 'Air'))), seaAltT: r1(sum(cur.map(seaAlt))) },
      };
    }
    case 'fleet': {
      const sea = cur.filter(s => s.mode === 'Sea'), total = teu(sea) || 1;
      const carriers = group(sea, s => s.carrier, (g, k) => ({ name: k, teu: teu(g), pct: r1((100 * teu(g)) / total), n: g.length })).sort((a, b) => b.teu - a.teu);
      const boxes = sea.flatMap(s => s.containers.map(c => ({ ...c, cbm: s.volumeCbm / s.containers.length, office: s.office, carrier: s.carrier })));
      const cap = (t: string) => (t === "20' GP" ? 33 : t === "40' HC" ? 76 : 67), payload = (t: string) => (t === "20' GP" ? 28 : 26.5);
      const types = ["20' GP", "40' GP", "40' HC", 'Reefer'];
      const vessels = group(sea, s => s.vessel, (g, k) => ({ vessel: k, carrier: g[0].carrier, voyages: new Set(g.map(s => s.voyage)).size, n: g.length, teu: teu(g), lanes: [...new Set(g.map(laneOf))].slice(0, 2).join(', ') })).sort((a, b) => b.teu - a.teu);
      return {
        carriers, types: types.map(t => { const b = boxes.filter(x => x.type === t); return { name: t, n: b.length, util: r1((avg(b.map(x => Math.min(1, x.cbm / cap(t)))) ?? 0) * 100), weightUtil: r1((avg(b.map(x => Math.min(1, x.weightKg / 1000 / payload(t)))) ?? 0) * 100), avgKg: Math.round(avg(b.map(x => x.weightKg)) ?? 0) }; }),
        util: (avg(boxes.map(b => Math.min(1, b.cbm / cap(b.type)))) ?? 0) * 100, avgKg: avg(boxes.map(b => b.weightKg)) ?? 0, avgCbm: avg(boxes.map(b => b.cbm)) ?? 0, boxes: boxes.length,
        light: boxes.length ? (100 * boxes.filter(b => b.weightKg < 8000).length) / boxes.length : 0,
        matrix: carriers.slice(0, 8).map(c => ({ carrier: c.name, ...Object.fromEntries(types.map(t => [t, boxes.filter(b => b.carrier === c.name && b.type === t).length])) })),
        offices: group(sea, s => s.office, (g, k) => ({ office: k, teu: teu(g), boxes: sum(g.map(s => s.containers.length)), n: g.length })).sort((a, b) => b.teu - a.teu),
        vessels, monthly: monthly(l => Object.fromEntries(types.map(t => [t, l.filter(s => s.mode === 'Sea').flatMap(s => s.containers).filter(c => c.type === t).length]))),
      };
    }
  }
  return null;
}

import { shipments, routePoints, NOW, PORTS, Shipment, laneOf } from './data';
import { densify, unwrap, pointAt, Pt } from './geo';

const DAY = 86400000;
const cache = new Map<string, Pt[]>();
/** dense [lng,lat] route for the map */
export function liveRoute(s: Shipment): Pt[] {
  let r = cache.get(s.job);
  if (!r) { r = densify(unwrap(routePoints(s).map(([la, lo]) => [lo, la] as Pt))); cache.set(s.job, r); }
  return r;
}
export function progressOf(s: Shipment) {
  if (s.ata) return 1; if (!s.atd) return 0;
  const a = Date.parse(s.atd), e = Math.max(Date.parse(s.eta), NOW.getTime() + DAY);
  return Math.min(0.985, Math.max(0, (NOW.getTime() - a) / (e - a)));
}
/** progress per real millisecond of fleet time (used by the client animation clock) */
export const ratePerMs = (s: Shipment) => (s.atd ? 1 / Math.max(DAY, Math.max(Date.parse(s.eta), NOW.getTime() + DAY) - Date.parse(s.atd)) : 0);

export const live = (client?: string | null) => shipments().filter(s => s.status === 'In transit' && (!client || s.client === client));
export function fleet(client?: string | null) {
  return live(client).map(s => { const r = liveRoute(s), p = progressOf(s), [lng, lat] = pointAt(r, p), span = Math.max(0.0001, Math.min(0.985, p + 0.05) - p), [nx, ny] = pointAt(r, p + span); return { job: s.job, mode: s.mode, lng: +lng.toFixed(3), lat: +lat.toFixed(3), nx: +nx.toFixed(3), ny: +ny.toFixed(3), span, p: +p.toFixed(4), rate: ratePerMs(s), late: Date.parse(s.eta) < NOW.getTime() }; });
}
export const liveRow = (s: Shipment) => ({ job: s.job, client: s.client, lane: laneOf(s), mode: s.mode, carrier: s.carrier, vessel: `${s.vessel} ${s.voyage}`.trim(), eta: s.eta, ref: s.ref, progress: progressOf(s), originName: PORTS[s.origin].name, destName: PORTS[s.dest].name });

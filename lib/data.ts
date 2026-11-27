// Deterministic, seeded shipment generator. Same seed -> same dataset on every boot.
// Fictional companies only; deterministic per seed.

export type Mode = 'Sea' | 'Air' | 'Road';
export type Status = 'Booked' | 'In transit' | 'Customs' | 'Delivered';
export interface Container { no: string; type: string; weightKg: number }
export interface Event { label: string; date: string; done: boolean; code?: string }
export interface Shipment {
  job: string; client: string; shipper: string; consignee: string;
  mode: Mode; load: string; origin: string; dest: string; hub: string | null;
  carrier: string; vessel: string; voyage: string; ref: string;
  containers: Container[]; teu: number; weightKg: number; volumeCbm: number; incoterm: string;
  booked: string; etd: string; atd: string | null; eta: string; ata: string | null;
  plannedDays: number; status: Status; revenue: number; cost: number;
  distanceKm: number; co2eKg: number; events: Event[]; refreshedAt: string;
  // ERP-style enrichment (see lib/erp.ts)
  office: string; pol: string; clientGroup: string; clientCode: string; mbl: string; hbl: string; orderNo: string;
  pickup: string; lastDelivery: string | null; etaOriginal: string; etdOriginal: string; rolled: boolean; ataMissing: boolean; partial: boolean;
  pieces: number; packages: number; chargeableKg: number; directVessel: boolean; shipperCity: string;
}

export const NOW = new Date('2024-12-09T08:47:00Z'); // Monday 08:47 — the dataset reference time
const DAY = 86400000;

function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const PORTS: Record<string, { name: string; lat: number; lon: number; region: string }> = {
  INNSA: { name: 'Nhava Sheva', lat: 18.95, lon: 72.95, region: 'IN' },
  INMUN: { name: 'Mundra', lat: 22.74, lon: 69.7, region: 'IN' },
  INMAA: { name: 'Chennai', lat: 13.1, lon: 80.3, region: 'INE' },
  LKCMB: { name: 'Colombo', lat: 6.95, lon: 79.85, region: 'INE' },
  BDCGP: { name: 'Chittagong', lat: 22.3, lon: 91.8, region: 'INE' },
  CNSHA: { name: 'Shanghai', lat: 31.23, lon: 121.5, region: 'CN' },
  CNNGB: { name: 'Ningbo', lat: 29.87, lon: 121.55, region: 'CN' },
  KRPUS: { name: 'Busan', lat: 35.1, lon: 129.04, region: 'CN' },
  VNSGN: { name: 'Ho Chi Minh City', lat: 10.77, lon: 106.7, region: 'SEA' },
  THLCH: { name: 'Laem Chabang', lat: 13.08, lon: 100.88, region: 'SEA' },
  SGSIN: { name: 'Singapore', lat: 1.26, lon: 103.84, region: 'SEA' },
  MYPKG: { name: 'Port Klang', lat: 3.0, lon: 101.39, region: 'SEA' },
  MYTPP: { name: 'Tanjung Pelepas', lat: 1.36, lon: 103.55, region: 'SEA' },
  AEJEA: { name: 'Jebel Ali', lat: 25.01, lon: 55.06, region: 'ME' },
  NLRTM: { name: 'Rotterdam', lat: 51.95, lon: 4.14, region: 'EU' },
  DEHAM: { name: 'Hamburg', lat: 53.54, lon: 9.97, region: 'EU' },
  BEANR: { name: 'Antwerp', lat: 51.26, lon: 4.4, region: 'EU' },
  GBFXT: { name: 'Felixstowe', lat: 51.96, lon: 1.35, region: 'EU' },
  ESVLC: { name: 'Valencia', lat: 39.45, lon: -0.32, region: 'MED' },
  FRLEH: { name: 'Le Havre', lat: 49.48, lon: 0.1, region: 'EU' },
  USNYC: { name: 'New York', lat: 40.67, lon: -74.04, region: 'US' },
  // airports + road nodes
  BOM: { name: 'Mumbai', lat: 19.09, lon: 72.87, region: 'IN' },
  DEL: { name: 'Delhi', lat: 28.56, lon: 77.1, region: 'IN' },
  PVG: { name: 'Shanghai Pudong', lat: 31.14, lon: 121.8, region: 'CN' },
  FRA: { name: 'Frankfurt', lat: 50.04, lon: 8.56, region: 'EU' },
  LHR: { name: 'London Heathrow', lat: 51.47, lon: -0.45, region: 'EU' },
  AMS: { name: 'Amsterdam', lat: 52.31, lon: 4.76, region: 'EU' },
  CDG: { name: 'Paris CDG', lat: 49.01, lon: 2.55, region: 'EU' },
  DEDUS: { name: 'Duisburg', lat: 51.43, lon: 6.76, region: 'EU' },
  FRPAR: { name: 'Paris', lat: 48.86, lon: 2.35, region: 'EU' },
  PLWAW: { name: 'Warsaw', lat: 52.23, lon: 21.01, region: 'EU' },
  ITMIL: { name: 'Milan', lat: 45.46, lon: 9.19, region: 'EU' },
};

// sea chokepoints used for routing lines on the map
// Sea corridors as [lat, lon] waypoints, written so straight segments stay on water.
// Suez / Med / Iberia / Biscay / Channel geometry adapted from the live-map prototype corridors.
type LL = [number, number];
const C: Record<string, LL[]> = {
  // port approaches (from port, heading out to the open-sea junction)
  INNSA: [[18.9, 72.6], [17.5, 71.5]], INMUN: [[22.6, 69.4], [22.45, 68.9], [21.0, 67.5]], INMAA: [[13.0, 80.6], [10.0, 81.6]], LKCMB: [[6.9, 79.6], [5.9, 79.8]],
  BDCGP: [[21.6, 91.5], [18.0, 89.5], [10.0, 84.5]], CNSHA: [[31.0, 122.6], [29.0, 123.3], [26.0, 120.6]], CNNGB: [[29.8, 122.4], [28.0, 122.4], [26.0, 120.6]],
  KRPUS: [[34.6, 129.2], [32.5, 127.0], [28.5, 124.0], [26.0, 120.6]], VNSGN: [[10.3, 107.2], [8.6, 107.0], [5.5, 105.8]], THLCH: [[12.6, 100.7], [10.5, 101.4], [7.5, 103.0], [5.5, 105.0]],
  SGSIN: [[1.2, 103.9]], MYTPP: [[1.3, 103.5]], MYPKG: [[2.9, 101.2], [2.6, 101.5], [1.9, 102.2], [1.55, 102.9], [1.2, 103.45]], AEJEA: [[25.4, 55.0], [25.9, 55.6], [26.5, 56.25], [26.55, 56.6], [26.0, 57.0], [25.0, 57.6], [23.4, 59.6], [22.5, 60.6]],
  // destination approaches (open sea → port)
  NLRTM: [[51.3, 2.3], [51.8, 3.4], [51.98, 3.9]], DEHAM: [[51.3, 2.3], [52.6, 3.6], [53.3, 4.3], [53.75, 5.5], [54.0, 7.0], [54.0, 8.2], [53.9, 8.6]], BEANR: [[51.4, 3.2], [51.45, 3.9]],
  GBFXT: [[51.4, 1.75], [51.9, 1.6]], FRLEH: [[49.9, -0.5], [49.55, 0.0]], ESVLC: [[38.0, 0.8], [39.3, -0.1]], USNYC: [[40.3, -73.6]],
  // trunk legs
  scs_n: [[23.0, 119.0], [18.0, 115.5], [12.0, 110.8]], scs_s: [[8.0, 108.8], [4.0, 106.0], [1.6, 104.7]], sgs: [[1.2, 104.0], [1.25, 103.6]],
  malacca: [[1.9, 102.2], [2.9, 100.9], [4.8, 99.0], [6.2, 97.0], [6.3, 94.5]], dondra: [[5.6, 82.5], [5.5, 80.6], [6.0, 78.5]],
  indiaW: [[8.0, 76.0], [12.0, 73.8], [15.0, 72.4]], arabian: [[13.2, 63.0]], aden: [[13.6, 55.2], [12.9, 51.0], [12.3, 45.0], [12.6, 43.4]],
  redsea: [[13.2, 42.9], [17.5, 39.8], [23.5, 36.6], [27.4, 34.1], [28.2, 33.3], [29.0, 32.75], [29.9, 32.57], [30.6, 32.33], [31.3, 32.33], [31.8, 32.3]],
  med: [[32.5, 30.0], [33.9, 24.0], [35.3, 15.0], [36.4, 13.0], [37.3, 11.4], [37.6, 10.0], [37.4, 8.5], [37.0, 2.0], [36.0, -2.5], [35.95, -5.6]],
  iberia: [[36.0, -7.2], [36.8, -9.3], [38.9, -9.9], [41.5, -10.0], [43.6, -10.2]], biscay: [[47.5, -6.0], [48.8, -6.0], [49.8, -4.5], [50.3, -2.5], [50.4, 0.5], [51.0, 1.5]],
  atlantic: [[36.0, -20.0], [36.5, -40.0], [39.5, -65.0]],
};
const rev = (l: LL[]) => [...l].reverse();
/** origin → Bab-el-Mandeb approach (Arabian Sea) */
function outbound(o: string): LL[] {
  const r = PORTS[o].region;
  if (o === 'INNSA' || o === 'INMUN') return C[o];
  if (o === 'AEJEA') return [...C.AEJEA];
  if (o === 'LKCMB') return [[6.9, 79.6], [7.2, 77.8], ...C.indiaW.slice(0, 1)];
  if (o === 'INMAA' || o === 'BDCGP') return [...C[o], ...C.dondra, ...C.indiaW.slice(0, 1)];
  const toSgp = r === 'CN' ? [...C[o], ...C.scs_n, ...C.scs_s] : [...C[o], ...C.scs_s.slice(-1)];
  return [...toSgp, ...C.sgs, ...C.malacca, ...C.dondra, ...C.indiaW.slice(0, 1)];
}
function trunkToEurope(dest: string): LL[] {
  const base = [...C.arabian, ...C.aden, ...C.redsea, ...C.med];
  if (PORTS[dest].region === 'MED') return [...base.slice(0, -3), ...C[dest]];
  if (dest === 'USNYC') return [...base, ...C.atlantic, ...C.USNYC];
  return [...base, ...C.iberia, ...C.biscay, ...C[dest]];
}
function seaPath(o: string, h: string | null, d: string): LL[] {
  const P = (c: string): LL => [PORTS[c].lat, PORTS[c].lon];
  if (!h) return [P(o), ...outbound(o), ...trunkToEurope(d), P(d)];
  // via a hub: origin → hub (feeder), then hub → destination (mother vessel)
  let feeder: LL[];
  const r0 = PORTS[o].region, toMalacca = (x: string) => [...C[x], ...(PORTS[x].region === 'CN' ? [...C.scs_n, ...C.scs_s] : C.scs_s.slice(-1)), ...C.sgs, ...C.malacca];
  if (h === 'LKCMB') feeder = r0 === 'IN' ? [...C[o], ...rev(C.indiaW), ...rev(C.dondra).slice(0, 1), ...rev(C.LKCMB)] : r0 === 'INE' ? [...C[o], [7.0, 82.4] as LL, [5.7, 81.2] as LL, ...rev(C.LKCMB)] : [...toMalacca(o), C.dondra[0], ...rev(C.LKCMB)];
  else if (h === 'AEJEA') feeder = [...(PORTS[o].region === 'IN' ? C[o] : [...outbound(o)]), ...rev(C.AEJEA)];
  else { // Singapore / Malaysian hubs
    const r = r0, east = r === 'CN' ? [...C[o], ...C.scs_n, ...C.scs_s] : r === 'SEA' ? [...C[o], ...C.scs_s.slice(-1)] : r === 'INE' ? [...C[o], ...rev(C.malacca)] : [...C[o], ...rev(C.indiaW), ...rev(C.dondra), ...rev(C.malacca)];
    feeder = [...east, ...(h !== 'SGSIN' && r !== 'IN' && r !== 'INE' ? C.sgs : []), ...(h === 'MYPKG' && r !== 'IN' && r !== 'INE' ? rev(C.MYPKG).slice(0, -1) : h === 'MYPKG' ? [] : rev(C[h]))];
  }
  const fromHub = h === 'LKCMB' ? [[6.9, 79.6] as LL, [7.2, 77.8] as LL, ...C.indiaW.slice(0, 1)] : h === 'AEJEA' ? [...C.AEJEA] : h === 'MYPKG' ? [[2.9, 101.2] as LL, ...C.malacca.slice(2), ...C.dondra, ...C.indiaW.slice(0, 1)] : [...C[h], ...C.sgs.slice(1), ...C.malacca, ...C.dondra, ...C.indiaW.slice(0, 1)];
  return [P(o), ...feeder, P(h), ...fromHub, ...trunkToEurope(d), P(d)];
}

function hav(a: [number, number], b: [number, number]) {
  const R = 6371, t = Math.PI / 180, dla = (b[0] - a[0]) * t, dlo = (b[1] - a[1]) * t;
  const x = Math.sin(dla / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dlo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
export function routePoints(s: Pick<Shipment, 'mode' | 'origin' | 'hub' | 'dest'>): [number, number][] {
  if (s.mode === 'Sea') return seaPath(s.origin, s.hub, s.dest);
  return [[PORTS[s.origin].lat, PORTS[s.origin].lon], [PORTS[s.dest].lat, PORTS[s.dest].lon]];
}
const pathKm = (p: [number, number][]) => p.slice(1).reduce((a, q, i) => a + hav(p[i], q), 0);

// ---------- ISO 6346 ----------
const LV: Record<string, number> = {};
(() => { let v = 10; for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') { if (v % 11 === 0) v++; LV[ch] = v; v++; } })();
export function checkDigit(s10: string) {
  let sum = 0;
  for (let i = 0; i < 10; i++) { const ch = s10[i]; const v = /[0-9]/.test(ch) ? +ch : LV[ch]; sum += v * 2 ** i; }
  return (sum % 11) % 10;
}
const fmtCtr = (owner: string, serial: number) => { const s = String(serial).padStart(6, '0'); return `${owner} ${s} ${checkDigit(owner + s)}`; };

// ---------- master data ----------
const SHIPPERS: Record<string, string[]> = {
  IN: ['Shree Ganesh Exports', 'Vardhman Textiles Mills', 'Rajlakshmi Overseas', 'Indo Craft Exports', 'Sunrise Agro Foods'],
  INE: ['Coromandel Garments', 'Lanka Apparel Holdings', 'Bengal Knitwear Ltd', 'Southern Granites Pvt Ltd'],
  CN: ['Ningbo Hengda Trading', 'Shanghai Rongsheng Imp & Exp', 'Busan Precision Co', 'Zhejiang Meilan Industrial'],
  SEA: ['Saigon Furniture JSC', 'Thai Union Packers', 'Mekong Outdoor Co', 'Siam Coffee Export'],
  EU: ['Duisburg Holzwerk GmbH', 'Mazovia Timber SA'],
};
import { CLIENTS } from './clients';
const SEA_DEST = ['NLRTM', 'NLRTM', 'NLRTM', 'DEHAM', 'DEHAM', 'BEANR', 'GBFXT', 'ESVLC', 'FRLEH', 'USNYC'];
const AIR_DEST = ['FRA', 'LHR', 'AMS', 'CDG'];
const ROAD_DEST = ['NLRTM', 'FRPAR', 'ITMIL', 'DEHAM'];
const CARRIERS_SEA = [
  { name: 'Maersk', owner: 'MSKU', w: 22, vessels: ['Alba Star', 'Maersk Essen', 'Mumbai Maersk', 'Maersk Kalmar'], url: 'https://www.maersk.com/tracking/' },
  { name: 'MSC', owner: 'MSCU', w: 19, vessels: ['MSC Gülsün', 'MSC Isabella', 'MSC Tessa', 'MSC Aries'], url: 'https://www.msc.com/en/track-a-shipment?trackingNumber=' },
  { name: 'CMA CGM', owner: 'CMAU', w: 15, vessels: ['CMA CGM Jacques Saadé', 'CMA CGM Marco Polo', 'CMA CGM Trocadero'], url: 'https://www.cma-cgm.com/ebusiness/tracking/search?SearchBy=Container&Reference=' },
  { name: 'Hapag-Lloyd', owner: 'HLCU', w: 12, vessels: ['Berlin Express', 'Al Nefud', 'Hamburg Express'], url: 'https://www.hapag-lloyd.com/en/online-business/track/track-by-container-solution.html?container=' },
  { name: 'ONE', owner: 'ONEU', w: 9, vessels: ['ONE Innovation', 'ONE Apus', 'ONE Stork'], url: 'https://ecomm.one-line.com/one-ecom/manage-shipment/cargo-tracking?ctrack-field=' },
  { name: 'Evergreen', owner: 'EGHU', w: 8, vessels: ['Ever Ace', 'Ever Given', 'Ever Alot'], url: 'https://ct.shipmentlink.com/servlet/TDB1_CargoTracking.do?CNTR=' },
  { name: 'COSCO', owner: 'CSNU', w: 8, vessels: ['COSCO Shipping Universe', 'COSCO Pride'], url: 'https://elines.coscoshipping.com/ebusiness/cargoTracking?number=' },
  { name: 'HMM', owner: 'HMMU', w: 7, vessels: ['HMM Algeciras', 'HMM Oslo'], url: 'https://www.hmm21.com/e-service/general/trackNTrace/TrackNTrace.do?numbers=' },
];
const CARRIERS_AIR = [
  { name: 'Lufthansa Cargo', prefix: '020' }, { name: 'Emirates SkyCargo', prefix: '176' }, { name: 'Qatar Airways Cargo', prefix: '157' }, { name: 'Air India', prefix: '098' },
];
const CARRIERS_ROAD = ['DSV Road', 'DHL Freight', 'Girteka'];
const HUBS = [['LKCMB', 36], ['SGSIN', 32], ['AEJEA', 17], ['MYPKG', 15], ['MYTPP', 8]] as const;
const INCOTERMS = ['FOB', 'FOB', 'FOB', 'CIF', 'EXW', 'DAP', 'CFR', 'FCA'];
const CT = [["20' GP", 1, 0.26], ["40' GP", 2, 0.22], ["40' HC", 2, 0.47], ['Reefer', 2, 0.05]] as const;
export const CO2_FACTOR: Record<Mode, number> = { Sea: 8.4, Air: 560, Road: 62 }; // g CO2e per tonne-km (GLEC-style defaults)

const iso = (t: number) => new Date(t).toISOString();

function pickW<T>(r: () => number, items: readonly T[], w: (t: T) => number): T {
  const tot = items.reduce((a, t) => a + w(t), 0); let x = r() * tot;
  for (const t of items) { x -= w(t); if (x <= 0) return t; } return items[items.length - 1];
}

function build(): Shipment[] {
  const r = mulberry32(20241209);
  const N = 2000, start = NOW.getTime() - 540 * DAY, out: Shipment[] = [];
  const serials: Record<string, number> = {};
  const nextCtr = (owner: string) => { serials[owner] = (serials[owner] ?? 400000 + Math.floor(r() * 50000)) + 1 + Math.floor(r() * 37); return fmtCtr(owner, serials[owner]); };
  const jobN = { 23: 4120, 24: 6980 } as Record<number, number>;
  // booking dates, growing volume over time (+~25% across window), ending ~3 weeks into the future
  const times: number[] = [];
  for (let i = 0; i < N; i++) { const u = Math.sqrt(0.55 + 0.45 * r()) ; times.push(start + ((u - Math.sqrt(0.55)) / (1 - Math.sqrt(0.55))) * 560 * DAY); }
  times.sort((a, b) => a - b);

  for (let i = 0; i < N; i++) {
    const booked = times[i];
    const cl = pickW(r, CLIENTS, c => c.w);
    const origin = cl.origins[Math.floor(r() * cl.origins.length)];
    const isAir = ['BOM', 'DEL', 'PVG'].includes(origin), isRoad = ['DEDUS', 'PLWAW'].includes(origin);
    const mode: Mode = isAir ? 'Air' : isRoad ? 'Road' : 'Sea';
    const dest = mode === 'Air' ? AIR_DEST[Math.floor(r() * 4)] : mode === 'Road' ? ROAD_DEST[Math.floor(r() * 4)] : SEA_DEST[Math.floor(r() * SEA_DEST.length)];
    let hub: string | null = null;
    if (mode === 'Sea' && r() < 0.38) {
      const opts = HUBS.filter(([h]) => h !== origin && !(PORTS[origin].region === 'IN' && ['SGSIN', 'MYPKG', 'MYTPP'].includes(h)) && !(PORTS[origin].region === 'CN' && h === 'AEJEA'));
      hub = pickW(r, opts, ([, w]) => w)[0];
    }
    const pts = routePoints({ mode, origin, hub, dest });
    const distanceKm = Math.round(pathKm(pts) * (mode === 'Road' ? 1.2 : 1));
    // transit days: sea ~ 18 knots effective incl. port calls, air 2-5 d door-to-door, road ~ 600 km/day
    let plannedDays = mode === 'Sea' ? Math.round(distanceKm / 600 + 3 + (hub ? 4 : 0)) : mode === 'Air' ? 2 + Math.round(r() * 2) : Math.max(1, Math.round(distanceKm / 600));
    const etd = booked + (mode === 'Sea' ? 6 + Math.floor(r() * 9) : 1 + Math.floor(r() * 3)) * DAY + 8 * 3600000;
    const late = r() < 0.042 ? 1 + Math.floor(r() * 5) : r() < 0.2 ? 0 : 0;
    const atdT = etd + late * DAY;
    const noise = mode === 'Sea' ? Math.round((r() + r() + r() - 1.5) * 2.4 + (hub ? (r() < 0.25 ? 3 + r() * 6 : 0) : 0) + (r() < 0.05 ? 6 + r() * 8 : 0)) : Math.round(r() * 1.4 - 0.3);
    const actualDays = Math.max(1, plannedDays + noise);
    const etaT = etd + plannedDays * DAY, ataT = atdT + actualDays * DAY;
    const now = NOW.getTime();
    let status: Status; let atd: string | null = null, ata: string | null = null;
    if (atdT > now) status = 'Booked';
    else if (ataT > now) { status = 'In transit'; atd = iso(atdT); }
    else { atd = iso(atdT); ata = iso(ataT); status = now - ataT < (mode === 'Air' ? 2 : 3) * DAY ? 'Customs' : 'Delivered'; }

    // equipment
    const containers: Container[] = []; let teu = 0, weightKg = 0, volumeCbm = 0, carrier = '', vessel = '', voyage = '', ref = '', load = '';
    if (mode === 'Sea') {
      const ca = pickW(r, CARRIERS_SEA, c => c.w); carrier = ca.name;
      vessel = ca.vessels[Math.floor(r() * ca.vessels.length)];
      voyage = `${200 + Math.floor(r() * 300)}${['W', 'E', 'W', 'N'][Math.floor(r() * 4)]}`;
      const n = r() < 0.55 ? 1 : r() < 0.7 ? 2 : 3 + Math.floor(r() * 3);
      const t = pickW(r, CT, x => x[2]);
      for (let k = 0; k < n; k++) {
        const kg = Math.round((t[1] === 1 ? 11000 + r() * 11000 : 7000 + r() * 16000) / 10) * 10;
        containers.push({ no: nextCtr(ca.owner), type: t[0], weightKg: kg }); teu += t[1]; weightKg += kg;
        volumeCbm += t[1] === 1 ? 24 + r() * 8 : t[0] === "40' HC" ? 58 + r() * 14 : 50 + r() * 14;
      }
      load = 'FCL'; ref = containers[0].no;
    } else if (mode === 'Air') {
      const ca = CARRIERS_AIR[Math.floor(r() * CARRIERS_AIR.length)]; carrier = ca.name;
      weightKg = Math.round(150 + r() * r() * 4200); volumeCbm = +(weightKg / 167 * (0.8 + r() * 0.5)).toFixed(1);
      const serial = 10000000 + Math.floor(r() * 89999999); ref = `${ca.prefix}-${String(serial).slice(0, 7)}${(Math.floor(serial / 10) % 7)}`;
      vessel = `${ca.prefix === '020' ? 'LH' : ca.prefix === '176' ? 'EK' : ca.prefix === '157' ? 'QR' : 'AI'} ${100 + Math.floor(r() * 800)}`; load = 'Air';
    } else {
      carrier = CARRIERS_ROAD[Math.floor(r() * 3)]; weightKg = Math.round(6000 + r() * 18000); volumeCbm = +(40 + r() * 48).toFixed(1);
      ref = `${['NL', 'PL', 'LT'][Math.floor(r() * 3)]}-${Math.floor(10 + r() * 89)}-${'BCDFGHJK'[Math.floor(r() * 8)]}${'LMNPRSTX'[Math.floor(r() * 8)]}-${Math.floor(100 + r() * 899)}`;
      vessel = 'FTL trailer'; load = 'FTL';
    }
    volumeCbm = +volumeCbm.toFixed(1);
    // money
    const base = mode === 'Sea' ? teu * (900 + distanceKm * 0.085) * (0.85 + r() * 0.35) : mode === 'Air' ? weightKg * (3.1 + r() * 1.4) + 180 : 1100 + distanceKm * 1.25;
    const seasonal = 1 + 0.12 * Math.sin(((new Date(booked).getUTCMonth() - 2) / 12) * Math.PI * 2);
    const revenue = Math.round(base * seasonal + 140);
    const m = Math.max(0.03, cl.margin + (r() - 0.5) * 0.12);
    const cost = Math.round(revenue * (1 - m));
    const co2eKg = Math.round((weightKg / 1000) * distanceKm * CO2_FACTOR[mode] / 1000 * (mode === 'Sea' ? 1 + teu * 0.05 : 1));

    const yy = new Date(booked).getUTCFullYear() % 100; jobN[yy] = (jobN[yy] ?? 0) + 1;
    const job = `LNK-${yy}-${String(jobN[yy]).padStart(5, '0')}`;

    // milestones
    const ev: Event[] = [];
    const push = (label: string, t: number, code?: string) => ev.push({ label, date: iso(t), done: t <= now, code });
    push('Booked', booked);
    if (mode === 'Sea') {
      push('Gate in', etd - 2 * DAY);
      push(`Departed ${origin}`, atdT, origin);
      if (hub) { const ht = atdT + Math.round(actualDays * 0.18) * DAY; push(`Transhipped ${hub}`, ht, hub); push(`Departed ${hub}`, ht + 2 * DAY, hub); }
      push(`Arrival ${dest}`, ataT, dest);
    } else {
      push(mode === 'Air' ? 'Received at origin' : 'Collected', etd - DAY);
      push(`Departed ${origin}`, atdT, origin);
      push(`Arrival ${dest}`, ataT, dest);
    }
    push('Delivered', ataT + (mode === 'Air' ? 1 : 3) * DAY);
    if (status !== 'Delivered') ev[ev.length - 1].done = false;
    if (status === 'Booked' || status === 'In transit') ev.forEach(e => { if (e.label.startsWith('Arrival')) e.done = false; });

    out.push({
      ...({} as Pick<Shipment, 'office' | 'pol' | 'clientGroup' | 'clientCode' | 'mbl' | 'hbl' | 'orderNo' | 'pickup' | 'lastDelivery' | 'etaOriginal' | 'etdOriginal' | 'rolled' | 'ataMissing' | 'partial' | 'pieces' | 'packages' | 'chargeableKg' | 'directVessel' | 'shipperCity'>),
      job, client: cl.name, shipper: (SHIPPERS[PORTS[origin].region] ?? SHIPPERS.IN)[Math.floor(r() * (SHIPPERS[PORTS[origin].region] ?? SHIPPERS.IN).length)], consignee: cl.name, mode, load, origin, dest, hub,
      carrier, vessel, voyage, ref, containers, teu, weightKg, volumeCbm, incoterm: INCOTERMS[Math.floor(r() * INCOTERMS.length)],
      booked: iso(booked), etd: iso(etd), atd, eta: iso(etaT), ata, plannedDays, status, revenue, cost, distanceKm, co2eKg, events: ev,
      refreshedAt: iso(now - (1 + Math.floor(r() * 5)) * 3600000),
    });
  }
  // the hero shipment from the film
  const hero = out.find(s => s.mode === 'Sea' && s.status === 'In transit' && s.client === 'Apex Textiles Ltd')!;
  const etd = Date.UTC(2024, 10, 28, 8), d = 20, eta = Date.UTC(2024, 11, 18, 8), atdT = etd;
  const c1 = fmtCtr('MSKU', 448210), c2 = fmtCtr('MSKU', 451187);
  Object.assign(hero, {
    job: 'LNK-24-08812', shipper: 'Vardhman Textiles Mills', origin: 'INNSA', dest: 'NLRTM', hub: 'LKCMB', carrier: 'Maersk', vessel: 'Alba Star', voyage: '214W',
    containers: [{ no: c1, type: "40' HC", weightKg: 9360 }, { no: c2, type: "40' HC", weightKg: 9060 }], teu: 4, weightKg: 18420, volumeCbm: 64.0, incoterm: 'FOB',
    booked: iso(Date.UTC(2024, 10, 22, 9)), etd: iso(etd), atd: iso(atdT), eta: iso(eta), ata: null, plannedDays: d, status: 'In transit', ref: c1,
    refreshedAt: iso(NOW.getTime() - 6 * 3600000),
    events: [
      { label: 'Booked', date: iso(Date.UTC(2024, 10, 22)), done: true }, { label: 'Gate in', date: iso(Date.UTC(2024, 10, 26)), done: true },
      { label: 'Departed INNSA', date: iso(Date.UTC(2024, 10, 28)), done: true, code: 'INNSA' }, { label: 'Transhipped LKCMB', date: iso(Date.UTC(2024, 11, 2)), done: true, code: 'LKCMB' },
      { label: 'Departed LKCMB', date: iso(Date.UTC(2024, 11, 4)), done: true, code: 'LKCMB' }, { label: 'Arrival NLRTM', date: iso(eta), done: false, code: 'NLRTM' },
    ],
  });
  const pts = routePoints(hero); hero.distanceKm = Math.round(pathKm(pts));
  hero.co2eKg = Math.round(18.42 * hero.distanceKm * CO2_FACTOR.Sea / 1000 * 1.2);
  return out.sort((a, b) => b.booked.localeCompare(a.booked));
}

let CACHE: Shipment[] | null = null;
export function shipments() { return (CACHE ??= enrich(build())); }
import { enrich } from './erp';
export const carrierUrl = (s: Shipment) => {
  const c = CARRIERS_SEA.find(c => c.name === s.carrier);
  if (c) return c.url + encodeURIComponent(s.ref.replace(/\s/g, ''));
  if (s.mode === 'Air') return `https://www.track-trace.com/aircargo#${s.ref}`;
  return null;
};
export const laneOf = (s: Shipment) => `${s.origin} > ${s.dest}`;
export const sleep = (min = 150, max = 400) => new Promise(r => setTimeout(r, min + Math.random() * (max - min)));

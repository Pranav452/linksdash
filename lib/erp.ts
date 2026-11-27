// Adds ERP-shaped fields and realistic quirks to the seeded shipments. Uses a per-job hash so the
// core dataset (lib/data.ts) stays unchanged and everything remains deterministic.
import type { Shipment } from './data';

const DAY = 86400000;
export function hrng(key: string) { let h = 2166136261; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619); let a = h >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const iso = (t: number) => new Date(t).toISOString();

export const OFFICES: Record<string, { name: string; code: string }> = {
  INNSA: { name: 'Mumbai', code: 'NH1' }, INMUN: { name: 'Mumbai', code: 'MUN' }, BOM: { name: 'Mumbai', code: 'BOM' },
  INMAA: { name: 'Chennai', code: 'MAA' }, LKCMB: { name: 'Chennai', code: 'CMB' }, BDCGP: { name: 'Chennai', code: 'CGP' }, DEL: { name: 'Delhi', code: 'DEL' },
  CNSHA: { name: 'Shanghai', code: 'SHA' }, CNNGB: { name: 'Shanghai', code: 'NGB' }, PVG: { name: 'Shanghai', code: 'PVG' }, KRPUS: { name: 'Shanghai', code: 'PUS' },
  VNSGN: { name: 'Singapore', code: 'SGN' }, THLCH: { name: 'Singapore', code: 'LCH' }, DEDUS: { name: 'Rotterdam', code: 'DUS' }, PLWAW: { name: 'Rotterdam', code: 'WAW' },
};
export const OFFICE_NAMES = ['Mumbai', 'Chennai', 'Delhi', 'Shanghai', 'Singapore', 'Rotterdam'];
import { CLIENT_BY_NAME } from './clients';
const SCAC: Record<string, string> = { Maersk: 'MAEU', MSC: 'MEDU', 'CMA CGM': 'CMDU', 'Hapag-Lloyd': 'HLCU', ONE: 'ONEY', Evergreen: 'EGLV', COSCO: 'COSU', HMM: 'HDMU' };
const CITY: Record<string, string> = { Mumbai: 'Bhiwandi', Chennai: 'Tiruppur', Delhi: 'Gurugram', Shanghai: 'Suzhou', Singapore: 'Bien Hoa', Rotterdam: 'Duisburg' };

export function enrich(list: Shipment[]): Shipment[] {
  const seq: Record<string, number> = {};
  for (const s of [...list].sort((a, b) => a.booked.localeCompare(b.booked))) {
    const r = hrng(s.job), o = OFFICES[s.origin] ?? { name: 'Mumbai', code: 'BOM' };
    s.office = o.name; s.pol = o.code; s.clientGroup = CLIENT_BY_NAME[s.client]?.group ?? 'Independent'; s.clientCode = CLIENT_BY_NAME[s.client]?.code ?? 'OTHER';
    s.shipperCity = CITY[o.name];
    seq[o.code] = (seq[o.code] ?? 1000) + 1;
    s.hbl = `LNK${o.code}${s.job.slice(4, 6)}${String(seq[o.code]).padStart(5, '0')}`;
    s.mbl = s.mode === 'Sea' ? `${SCAC[s.carrier] ?? 'MAEU'}${Math.floor(200000000 + r() * 799999999)}` : s.mode === 'Air' ? s.ref : `CMR-${Math.floor(100000 + r() * 899999)}`;
    s.orderNo = `PO-${Math.floor(4000 + r() * 5999)}`;
    s.pieces = s.mode === 'Air' ? Math.ceil(s.weightKg / 35) : Math.ceil(s.weightKg / 22);
    s.packages = Math.ceil(s.pieces / (s.mode === 'Air' ? 3 : 12));
    s.chargeableKg = s.mode === 'Air' ? Math.round(Math.max(s.weightKg, s.volumeCbm * 167)) : s.weightKg;
    s.directVessel = !s.hub;
    const etd = Date.parse(s.etd), eta = Date.parse(s.eta);
    s.pickup = iso(etd - (2 + Math.floor(r() * 5)) * DAY);
    // rolled bookings: original ETD a week earlier
    s.rolled = s.mode === 'Sea' && r() < 0.06; s.etdOriginal = iso(s.rolled ? etd - 7 * DAY : etd);
    // ETA revisions
    const shift = r() < 0.32 ? Math.round((r() - 0.35) * 8) : 0; s.etaOriginal = iso(eta - shift * DAY);
    s.partial = s.containers.length > 1 && r() < 0.3;
    if (s.ata) {
      const del = s.events.find(e => e.label === 'Delivered');
      const last = Date.parse(s.ata) + (1 + Math.floor(r() * 5)) * DAY + (s.partial ? (2 + Math.floor(r() * 6)) * DAY : 0);
      s.lastDelivery = s.status === 'Delivered' ? iso(Math.max(last, del ? Date.parse(del.date) : 0)) : null;
      if (del) del.date = s.lastDelivery ?? del.date;
    } else s.lastDelivery = null;
    // data quirk: ~3% delivered without an ATA recorded
    s.ataMissing = s.status === 'Delivered' && r() < 0.03;
    if (s.rolled) s.events.splice(1, 0, { label: 'Booking rolled', date: iso(etd - 9 * DAY), done: true });
    if (shift) s.events.push({ label: `ETA changed ${shift > 0 ? '+' : ''}${shift} d`, date: iso(Math.min(eta, Date.parse(s.etd) + 3 * DAY)), done: Date.parse(s.etd) + 3 * DAY < Date.parse('2024-12-09T08:47:00Z') });
    s.events.sort((a, b) => a.date.localeCompare(b.date));
  }
  return list;
}

/** analysis-friendly ATA: missing ATA is treated as unknown */
export const ataOf = (s: Shipment) => (s.ataMissing ? null : s.ata);

export function chargesOf(s: Shipment) {
  const r = hrng(s.job + 'c'), rev = s.revenue, cost = s.cost;
  const split = s.mode === 'Sea' ? [['Ocean freight', 0.6], ['BAF / fuel', 0.1], ['THC origin', 0.07], ['THC destination', 0.08], ['Documentation', 0.03], ['Customs clearance', 0.05], ['Delivery', 0.07]]
    : s.mode === 'Air' ? [['Air freight', 0.66], ['Fuel surcharge', 0.12], ['Security surcharge', 0.04], ['Handling origin', 0.05], ['Customs clearance', 0.06], ['Delivery', 0.07]]
      : [['Road freight', 0.78], ['Fuel surcharge', 0.09], ['Tolls', 0.05], ['Delivery', 0.08]];
  let accR = 0, accC = 0;
  return split.map(([name, w], i) => {
    const last = i === split.length - 1, j = 1 + (r() - 0.5) * 0.1;
    const sell = last ? rev - accR : Math.round(rev * (w as number) * j), buy = last ? cost - accC : Math.round(cost * (w as number) * j);
    accR += sell; accC += buy; return { name: name as string, sell, buy, margin: sell - buy };
  });
}
export function invoiceOf(s: Shipment) {
  if (!s.atd) return null;
  const r = hrng(s.job + 'i'), date = Date.parse(s.atd) + 2 * DAY, due = date + 30 * DAY, now = Date.parse('2024-12-09T08:47:00Z');
  const paid = due < now ? r() < 0.86 : r() < 0.25;
  return { no: `INV-${s.job.slice(4, 6)}-${s.job.slice(-5)}`, date: iso(date), due: iso(due), amount: s.revenue, paid, overdueDays: !paid && due < now ? Math.round((now - due) / DAY) : 0 };
}
export function documentsOf(s: Shipment) {
  const d = (t: string, k: number) => iso(Date.parse(t) + k * DAY);
  const docs = [
    { name: `Booking_confirmation_${s.job}.pdf`, type: 'Booking confirmation', date: d(s.booked, 0), size: 84 },
    { name: `Commercial_invoice_${s.orderNo}.pdf`, type: 'Commercial invoice', date: d(s.pickup, -1), size: 212 },
    { name: `Packing_list_${s.orderNo}.xlsx`, type: 'Packing list', date: d(s.pickup, -1), size: 46 },
  ];
  if (s.atd) docs.push(s.mode === 'Sea' ? { name: `${s.mbl}_MBL_draft.pdf`, type: 'Master B/L', date: d(s.atd, 1), size: 158 } : s.mode === 'Air' ? { name: `MAWB_${s.ref}.pdf`, type: 'Air waybill', date: d(s.atd, 0), size: 96 } : { name: `${s.mbl}.pdf`, type: 'CMR', date: d(s.atd, 0), size: 71 });
  if (s.atd && s.mode !== 'Road') docs.push({ name: `${s.hbl}_HBL.pdf`, type: s.mode === 'Air' ? 'House AWB' : 'House B/L', date: d(s.atd, 1), size: 132 });
  if (s.ata) docs.push({ name: `Arrival_notice_${s.job}.pdf`, type: 'Arrival notice', date: d(s.ata, -2), size: 64 }, { name: `Customs_entry_${s.job}.pdf`, type: 'Customs declaration', date: d(s.ata, 1), size: 188 });
  if (s.lastDelivery) docs.push({ name: `POD_${s.job}.pdf`, type: 'Proof of delivery', date: s.lastDelivery, size: 540 });
  const inv = invoiceOf(s); if (inv) docs.push({ name: `${inv.no}.pdf`, type: 'Invoice', date: inv.date, size: 77 });
  return docs.sort((a, b) => a.date.localeCompare(b.date));
}
export function auditOf(s: Shipment) {
  const users = ['priya.n', 'arjun.k', 'meera.s', 'tom.v', 'linh.t', 'system'];
  const r = hrng(s.job + 'a'), u = () => users[Math.floor(r() * 5)];
  const log = [{ at: s.booked, user: u(), action: 'Job created', detail: `${s.mode} ${s.load} · ${s.origin} → ${s.dest}` }];
  if (s.rolled) log.push({ at: iso(Date.parse(s.etdOriginal) - 2 * DAY), user: 'system', action: 'Booking rolled', detail: `ETD ${s.etdOriginal.slice(0, 10)} → ${s.etd.slice(0, 10)} (vessel cut-off missed)` });
  if (s.etaOriginal !== s.eta) log.push({ at: iso(Date.parse(s.etd) + 3 * DAY), user: 'system', action: 'ETA updated by carrier feed', detail: `${s.etaOriginal.slice(0, 10)} → ${s.eta.slice(0, 10)}` });
  if (s.atd) log.push({ at: s.atd, user: 'system', action: 'Departure confirmed', detail: `${s.vessel} ${s.voyage}`.trim() });
  if (s.atd) log.push({ at: iso(Date.parse(s.atd) + 2 * DAY), user: u(), action: 'Invoice issued', detail: invoiceOf(s)?.no ?? '' });
  if (s.ata) log.push({ at: s.ata, user: 'system', action: 'Arrival confirmed', detail: s.dest });
  if (s.ataMissing) log.push({ at: s.lastDelivery ?? s.eta, user: u(), action: 'Data check', detail: 'ATA not received from carrier — delivered status set manually' });
  if (s.partial) log.push({ at: s.lastDelivery ?? s.eta, user: u(), action: 'Partial delivery', detail: `${s.containers.length} containers delivered on separate days` });
  return log.sort((a, b) => a.at.localeCompare(b.at));
}
export function notesOf(s: Shipment) {
  const r = hrng(s.job + 'n'), n: { at: string; user: string; text: string }[] = [];
  if (s.clientGroup === 'Halden Life Sciences') n.push({ at: s.booked, user: 'meera.s', text: 'Temperature log required at destination — share with consignee QA.' });
  if (s.rolled) n.push({ at: s.etdOriginal, user: 'arjun.k', text: 'Customer informed of roll-over; no penalty under contract.' });
  if (r() < 0.3) n.push({ at: s.etd, user: 'priya.n', text: 'Consignee requested delivery slot before 10:00.' });
  if (s.partial) n.push({ at: s.ata ?? s.eta, user: 'tom.v', text: 'Warehouse capacity — split delivery agreed with consignee.' });
  return n;
}

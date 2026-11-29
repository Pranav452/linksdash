// Bajaj Auto tenant data store. The dataset is client data: it is never bundled or committed.
// Source (first that exists): BAJAJ_DATA_URL (private signed URL, fetched server-side) -> BAJAJ_DATA_PATH -> data/private/bajaj/bajaj.json
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { verify, tenantOf, SESSION_COOKIE } from '@/lib/auth';
import { nameCase, isOrderParty, countryName } from './names';

export type Src = { source: 'sheet' | 'carrier-live' | 'estimated' | 'erp'; method: string } | null;
export interface Party { name: string; address: string | null; city: string | null; country: string | null }
export interface ErpInvoice { no: string; date: string | null; cur: string; amount: number; inr: number }
/** enrichment from the Links job file (all optional: older datasets do not carry it) */
export interface Erp {
  jobs: string[]; consignee: Party | null; toOrder: boolean; buyer: Party | null; mbl: string | null; hbl: string | null;
  freightTerms: 'Collect' | 'Prepaid' | null; exWorks: boolean; billed: { inr: number; invoices: ErpInvoice[]; allocated: boolean } | null; sailed: string | null;
}
export interface Ctr { no: string; valid: boolean }
export interface WO {
  wo: string; tab: string; port: string | null; portRaw: string | null; countryRaw: string | null; country: string | null; pod: string | null; veh: string | null; qty: number | null; cont: number | null; ctype: string | null; cargo: string | null;
  stuffing: string | null; vslRaw: string | null; vessel: string | null; voyage: string | null; line: string | null; agent: string | null; transporter: string | null; plant: string | null; po: string | null; lc: string | null; lcDate: string | null;
  haz: boolean | null; consignee: string | null; remark: string | null; doGiven: string | null; booking: string | null; containerList: Ctr[]; polGate: string | null; gateOpen: string | null; gateCutoff: string | null; siCutoff: string | null;
  doEtd: string | null; curEtd: string | null; etaSheet: string | null; sob: string | null; vgm: string | null; si: string | null; bl: string | null; blDate: string | null; blHandover: string | null; ffJob: string | null; payStatus: string | null;
  clearance: string | null; openOrder: string | null; bufferYard: string | null; edoc: string | null; courier: string | null; pickup: string | null; dispatch: string | null; reported: string | null; gatedIn: string | null; sb: string | null; sbDate: string | null; hbl: string | null;
  family: string | null; model: string | null; category: string | null; variant: string | null; packState: string; nContainers: number | null; estKg: number | null; estCbm: number | null; unitKg: number | null; unitCbm: number | null; estMethod?: string; box?: string;
  volUtil?: number; wtUtil?: number; teu: number; etd: string | null; atd: string | null; eta: string | null; ata: string | null; transitDays: number | null; tsLegs: { date: string; location: string; event: string }[];
  prov: Record<string, Src>; status: 'Arrived' | 'In transit' | 'Gated in' | 'Pre-carriage' | 'Planned'; statusEst: boolean; live: { provider: string; status: string; pod: string; fetchedAt: string; number: string; podConfirmed: boolean; summary: string } | null;
  distanceKm: number | null; co2eKg: number | null; co2Method?: string; bufferIds: number[]; erp?: Erp;
}
export type WorkOrder = WO;
/** the party the cargo is really for: the buyer when the BL is consigned to order, else the BL consignee */
export const partyOf = (w: { erp?: Erp | null }): (Party & { toOrder: boolean }) | null => {
  const e = w.erp; if (!e) return null;
  const real = (p: Party | null | undefined) => (p?.name && !isOrderParty(p.name) ? p : null);
  const toOrder = !!e.toOrder || isOrderParty(e.consignee?.name);
  const p = toOrder ? real(e.buyer) : real(e.consignee) ?? real(e.buyer);
  return p ? { ...p, toOrder } : null;
};
export const billedOf = (w: { erp?: Erp | null }) => (w.erp?.billed && Number.isFinite(w.erp.billed.inr) ? w.erp.billed.inr : null);
export interface Buffer { id: number; wo: string; port: string | null; country: string | null; veh: string | null; qty: number | null; cont: number | null; line: string | null; agent: string | null; transporter: string | null; plant: string | null; booking: string | null; gate: string | null; reason: string | null; reasonGroup: string;
  finalStuffing: string | null; plannedVsl: string | null; gateOpen: string | null; portCut: string | null; etd: string | null; pickup: string | null; stuffed: string | null; reported: string | null; actualGateOpen: string | null; actualEtd: string | null; tatBuffer: number | null; tatGateOpen: number | null; haz: boolean; linked: boolean }
export interface Charge { wo: string; port: string | null; country: string | null; veh: string | null; qty: number | null; cont: number | null; line: string | null; agent: string | null; transporter: string | null; plant: string | null; booking: string | null; gate: string | null; reason: string | null; reasonGroup: string;
  vessel: string | null; gateOpen: string | null; etd: string | null; pickup: string | null; stuffed: string | null; gateIn: string | null; actualEtd: string | null; totalDays: number | null; freeDays: number | null; detentionDays: number | null; perDay: number | null; total: number | null; payable: number | null; currency: 'INR'; sheet: string; linked: boolean }
export interface Lane { code: string; name: string; country: string; lat: number; lon: number; transit: number; hub: string | null; hubName: string | null; hubAt: [number, number] | null; note: string; wp: [number, number][]; km: number }
export interface Family { key: string; label: string; category: string; kerbKg: number; crate: [number, number, number] }
export interface Dataset { generatedAt: string; today: string; sources: string[]; workOrders: WO[]; buffer: Buffer[]; charges: Charge[]; lanes: Record<string, Lane>; hubs: Record<string, { name: string; lat: number; lon: number }>;
  families: Record<string, Family>; boxes: Record<string, { inner: [number, number, number]; payload: number; tare: number }>; co2: { main: number; feeder: number }; quality: Record<string, unknown> }

export const TODAY = '2026-11-28';
let CACHE: { at: number; ds: Dataset | null; err?: string; mt: number } | null = null;
const localPath = () => process.env.BAJAJ_DATA_PATH || path.join(process.cwd(), 'data', 'private', 'bajaj', 'bajaj.json');
const TTL = 10 * 60 * 1000;

async function load(): Promise<Dataset | null> {
  const url = process.env.BAJAJ_DATA_URL;
  if (url) {
    const r = await fetch(url, { cache: 'no-store', headers: process.env.BAJAJ_DATA_TOKEN ? { Authorization: `Bearer ${process.env.BAJAJ_DATA_TOKEN}` } : {} });
    if (!r.ok) throw new Error(`Data URL answered ${r.status}`);
    return (await r.json()) as Dataset;
  }
  const p = localPath();
  if (!fs.existsSync(p)) return null;
  return JSON.parse(await fs.promises.readFile(p, 'utf8')) as Dataset;
}
/** cached dataset (null when no data file has been supplied) */
export async function dataset(): Promise<Dataset | null> {
  const p = localPath(); const mt = !process.env.BAJAJ_DATA_URL && fs.existsSync(p) ? fs.statSync(p).mtimeMs : 0;
  if (CACHE && Date.now() - CACHE.at < TTL && CACHE.mt === mt) return CACHE.ds;
  try { const ds = await load(); CACHE = { at: Date.now(), ds, mt }; index(ds); return ds; }
  catch (e) { CACHE = { at: Date.now() - TTL + 30000, ds: null, err: String(e), mt }; return null; }
}
let BY: Map<string, WO> = new Map();
/** provenance methods come from the import with raw sheet column names — rewrite them once into client-facing wording */
const COLS: [RegExp, string][] = [
  [/^sheet: FINAL VSL SOB \(actual\)$/, 'Work-order sheet: final vessel on-board date (actual sailing)'], [/^FINAL VSL SOB$/, 'Work-order sheet: final vessel on-board date'],
  [/^sheet: CURRENT ETD$/, 'Work-order sheet: current ETD'], [/^sheet: DO ETD$/, 'Work-order sheet: ETD on the delivery order'], [/^ETA AT DESTINATION$/, 'Work-order sheet: ETA at destination'],
  [/^ETD \(FINAL VSL SOB \(actual\)\)/, 'Actual sailing date'], [/^ETD \(CURRENT ETD\)/, 'Current ETD'], [/^ETD \(DO ETD\)/, 'ETD on the delivery order'],
  [/NSA→/g, 'Nhava Sheva → '], [/ETA has passed: arrival assumed on ETA/, 'ETA has passed without a carrier confirmation: arrival assumed on the ETA'],
];
const human = (m: string) => COLS.reduce((s, [re, r]) => s.replace(re, r), m);
function index(ds: Dataset | null) {
  BY = new Map((ds?.workOrders ?? []).map(w => [w.wo, w]));
  for (const w of ds?.workOrders ?? []) {
    for (const v of Object.values(w.prov ?? {})) if (v && typeof v.method === 'string') v.method = human(v.method);
    const e = w.erp; if (!e) continue;
    for (const p of [e.consignee, e.buyer]) if (p) { p.name = nameCase(p.name) ?? p.name; p.address = nameCase(p.address); p.city = nameCase(p.city); p.country = countryName(p.country); }
    if (e.toOrder || isOrderParty(e.consignee?.name)) e.toOrder = true;
  }
}
export const woByNo = (no: string) => BY.get(no);

/** Server-side tenant guard for every /api/bajaj route (defence in depth on top of proxy.ts). */
export async function guard(req: NextRequest): Promise<{ ds: Dataset } | NextResponse> {
  const user = await verify(req.cookies.get(SESSION_COOKIE)?.value);
  if (tenantOf(user) !== 'bajaj') return NextResponse.json({ error: 'Not available in this workspace' }, { status: 403 });
  const ds = await dataset();
  if (!ds) return NextResponse.json({ error: 'No data loaded', noData: true }, { status: 503 });
  return { ds };
}

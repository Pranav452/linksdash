// Builds the per-work-order analytics file in ONE pass on the server (milestones, legs, benchmarks, docs, provenance).
import type { Dataset, WO, Src } from './store';
import { TODAY, partyOf } from './store';
import { isOrderParty } from './names';
import { loadPlan, progressOf, cutoff, ctrs, payBucket, edocBucket } from './query';
import { benchmarks, legsOf, transitOf, slipOf, co2PerTeu, days, LEGS, type GroupBench } from './woBench';

export type Source = 'sheet' | 'estimated' | 'carrier-live' | 'reference' | 'derived' | 'erp';
export type Milestone = { key: string; label: string; group: string; planned: string | null; plannedLabel?: string; revised?: string | null; actual: string | null; actualEst?: boolean;
  variance: number | null; tone: 'late' | 'early' | 'on' | 'warn' | null; chip: string | null; state: 'done' | 'pending' | 'missing' | 'plan'; src: Source; note?: string };

const STAGE: Record<WO['status'], number> = { Planned: 0, 'Pre-carriage': 1, 'Gated in': 2, 'In transit': 3, Arrived: 4 };
const sum = (xs: (number | null)[]) => xs.reduce<number>((s, x) => s + (x ?? 0), 0);
const slimBench = (b: GroupBench | undefined) => (b ? { n: b.n, legs: b.legs, transitSheet: b.transitSheet, slip: b.slip, cutoffOnTimePct: b.cutoffOnTimePct, co2PerTeuAvg: b.co2PerTeuAvg, co2AvgKg: b.co2AvgKg, co2N: b.co2N, bufferPct: b.bufferPct, chargesPct: b.chargesPct } : null);

export function woFile(ds: Dataset, w: WO) {
  const B = benchmarks(ds), lane = w.pod ? ds.lanes[w.pod] ?? null : null;
  const laneB = w.pod ? B.lane.get(w.pod) : undefined, lineB = B.line.get(w.tab);
  const buffer = w.bufferIds.map(i => ds.buffer[i]).filter(Boolean);
  const charges = ds.charges.filter(c => c.wo === w.wo);
  const b0 = buffer[0];
  const st = STAGE[w.status] ?? 0, stEst = w.statusEst;
  const etaEst = (w.prov.eta?.source ?? 'estimated') === 'estimated', ataEst = (w.prov.ata?.source ?? 'estimated') === 'estimated';
  const departed = w.sob ?? w.atd;
  const e = w.erp ?? null, party = partyOf(w), hbl = w.hbl ?? e?.hbl ?? null;
  const erp = e ? { jobs: (e.jobs ?? []).filter(Boolean), consignee: e.consignee?.name && !isOrderParty(e.consignee.name) ? e.consignee : null, toOrder: !!e.toOrder, buyer: e.buyer?.name && !isOrderParty(e.buyer.name) ? e.buyer : null, mbl: e.mbl ?? null, hbl: e.hbl ?? null,
    freightTerms: e.freightTerms ?? null, exWorks: !!e.exWorks, sailed: e.sailed ?? null,
    billed: e.billed ? { inr: e.billed.inr ?? 0, allocated: !!e.billed.allocated, invoices: (e.billed.invoices ?? []).slice().sort((a, b) => (a.date ?? '') < (b.date ?? '') ? -1 : 1) } : null } : null;

  // ---------- planned vs actual timeline ----------
  const M: Milestone[] = [];
  // stuffing / gate-open actuals exist only on the buffer-yard sheet: without them the row is a plan, not a gap
  const planOnly = new Set(['stuffing', 'gateOpen']);
  const add = (m: Omit<Milestone, 'state' | 'variance' | 'tone' | 'chip'> & Partial<Pick<Milestone, 'variance' | 'tone' | 'chip'>>, stage: number) => {
    const state: Milestone['state'] = m.actual ? 'done' : planOnly.has(m.key) && m.planned ? 'plan' : st > stage ? 'missing' : 'pending';
    M.push({ variance: null, tone: null, chip: null, ...m, state });
  };
  const vs = (actual: string | null, plan: string | null, lateWord = 'late', earlyWord = 'early') => {
    const v = days(plan, actual); if (v == null) return {};
    return { variance: v, tone: v > 0 ? 'late' as const : v < 0 ? 'early' as const : 'on' as const, chip: v > 0 ? `${lateWord} +${v} d` : v < 0 ? `${earlyWord} ${-v} d` : 'on plan' };
  };
  add({ key: 'doGiven', label: 'D/O given', group: 'Booking', planned: null, actual: w.doGiven, src: 'sheet' }, 0);
  add({ key: 'stuffing', label: 'Stuffing at plant', group: 'Plant', planned: w.stuffing, plannedLabel: 'final stuffing', actual: b0?.stuffed ?? null, src: 'sheet', ...vs(b0?.stuffed ?? null, w.stuffing) }, 1);
  add({ key: 'pickup', label: 'Empty container pick-up', group: 'Plant', planned: null, actual: w.pickup, src: 'sheet' }, 1);
  add({ key: 'dispatch', label: 'Dispatched from plant', group: 'Plant', planned: null, actual: w.dispatch, src: 'sheet' }, 1);
  add({ key: 'gateOpen', label: 'Terminal gate open', group: 'Port', planned: w.gateOpen, plannedLabel: 'gate open', actual: b0?.actualGateOpen ?? null, src: 'sheet', note: b0?.actualGateOpen ? 'Actual gate opening from the buffer-yard sheet' : undefined, ...vs(b0?.actualGateOpen ?? null, w.gateOpen) }, 2);
  { const v = days(w.gateOpen, w.reported); add({ key: 'reported', label: 'Reported at Nhava Sheva', group: 'Port', planned: w.gateOpen, plannedLabel: 'gate open', actual: w.reported, src: 'sheet',
    ...(v != null ? { variance: v, tone: v < 0 ? 'warn' as const : 'on' as const, chip: v < 0 ? `${-v} d before gate open` : 'after gate open' } : {}) }, 1); }
  add({ key: 'gatedIn', label: 'Gated in at terminal', group: 'Port', planned: w.gateCutoff, plannedLabel: 'gate cut-off', actual: w.gatedIn, src: 'sheet', ...vs(w.gatedIn, w.gateCutoff, 'late', 'early') }, 2);
  add({ key: 'si', label: 'Shipping instructions (SI)', group: 'Documents', planned: w.siCutoff, plannedLabel: 'SI cut-off', actual: w.si, src: 'sheet', ...vs(w.si, w.siCutoff, 'late', 'early') }, 2);
  add({ key: 'vgm', label: 'VGM submitted', group: 'Documents', planned: null, actual: w.vgm, src: 'sheet' }, 2);
  add({ key: 'sb', label: 'Shipping bill filed', group: 'Documents', planned: null, actual: w.sbDate, src: 'sheet' }, 2);
  add({ key: 'departure', label: 'Shipped on board · departure', group: 'Sea', planned: w.doEtd, plannedLabel: 'ETD at D/O', revised: w.curEtd, actual: departed, src: !w.sob && w.prov.atd?.source === 'erp' ? 'erp' : 'sheet', ...vs(departed, w.doEtd, 'slipped', 'early') }, 3);
  add({ key: 'blDate', label: 'BL issued', group: 'Documents', planned: null, actual: w.blDate, src: 'sheet' }, 3);
  add({ key: 'blHandover', label: 'BL handed over', group: 'Documents', planned: null, actual: w.blHandover, src: 'sheet', ...(w.blDate && w.blHandover ? { chip: `${days(w.blDate, w.blHandover)} d after BL`, tone: null } : {}) }, 3);
  if (w.courier) add({ key: 'courier', label: 'Documents couriered', group: 'Documents', planned: null, actual: w.courier, src: 'sheet' }, 3);
  add({ key: 'arrival', label: `Arrival${lane ? ' at ' + lane.name : ''}`, group: 'Sea', planned: w.eta, plannedLabel: etaEst ? 'ETA (est.)' : 'ETA', actual: w.status === 'Arrived' ? w.ata : null, actualEst: ataEst, src: ataEst ? 'estimated' : 'sheet' }, 4);
  M.sort((a, b) => ((a.actual ?? a.planned ?? '9') < (b.actual ?? b.planned ?? '9') ? -1 : (a.actual ?? a.planned ?? '9') > (b.actual ?? b.planned ?? '9') ? 1 : 0));

  // ---------- stage progress (header bar) ----------
  const stages = [
    { label: 'D/O given', date: w.doGiven, done: !!w.doGiven || st >= 1, est: false },
    { label: 'Picked up', date: w.pickup ?? w.dispatch, done: !!(w.pickup ?? w.dispatch) || st >= 1, est: false },
    { label: 'Gated in', date: w.gatedIn, done: !!w.gatedIn || st >= 2, est: false },
    { label: 'Departed', date: departed, done: !!departed && departed <= TODAY || st >= 3, est: false },
    { label: 'Arrived', date: w.status === 'Arrived' ? w.ata : w.eta, done: st >= 4, est: w.status === 'Arrived' ? ataEst : etaEst },
  ];
  const lastDone = stages.reduce((a, s, i) => (s.done ? i : a), -1);
  const sea = progressOf(w);
  const progress = lastDone >= 4 ? 1 : lastDone === 3 ? (3 + sea) / 4 : Math.max(0, lastDone) / 4;

  // ---------- containers (est. per-box split) ----------
  const nC = ctrs(w) || w.containerList.length;
  const qty = w.qty ?? 0;
  const per = (i: number) => (nC && qty ? Math.floor(qty / nC) + (i < qty % nC ? 1 : 0) : null);
  const plan = loadPlan(ds, w, 0);
  const rows = Math.max(nC, w.containerList.length);
  const containers = Array.from({ length: rows }, (_, i) => { const c = w.containerList[i]; return { i, no: c?.no ?? null, valid: c?.valid ?? null, ctype: w.ctype, teu: w.ctype === '20GP' ? 1 : w.ctype === 'LCL' ? 0 : 2, unitsEst: per(i), kgEst: w.estKg && nC ? Math.round(w.estKg / nC) : null, pkgs: plan ? plan.units.length : null }; });

  // ---------- documents ----------
  const doc = (key: string, label: string, ref: string | null, date: string | null, stage: number, extra?: string) => ({ key, label, ref, date, extra: extra ?? null, state: (date || ref ? 'done' : st > stage ? 'missing' : 'pending') as 'done' | 'pending' | 'missing' });
  const docs = [
    doc('do', 'Delivery order (D/O)', null, w.doGiven, 0),
    doc('si', 'Shipping instructions (SI)', null, w.si, 2, w.siCutoff ? `cut-off ${w.siCutoff}` : undefined),
    doc('vgm', 'Verified gross mass (VGM)', null, w.vgm, 2),
    doc('sb', 'Shipping bill', w.sb, w.sbDate, 2),
    doc('bl', 'Bill of lading', w.bl ?? erp?.mbl ?? null, w.blDate, 3),
    ...(hbl ? [doc('hbl', 'House bill of lading', hbl, null, 3)] : []),
    doc('blh', 'BL handover', null, w.blHandover, 3),
    { ...doc('lc', 'Letter of credit', w.lc, w.lcDate, 9), state: (w.lc || w.lcDate ? 'done' : 'na') as 'done' | 'na' },
    ...(w.courier ? [doc('courier', 'Documents couriered', null, w.courier, 3)] : []),
  ];

  // ---------- provenance ----------
  const P = (field: string, value: string | number | null | undefined, source: Source, method: string) => ({ field, value: value == null || value === '' ? null : String(value), source, method });
  const fromSrc = (s: Src | undefined): Source => (s?.source ?? 'derived') as Source;
  const sheetM = `Work-order workbook · ${w.tab} tab`;
  const provenance = [
    P('Status', w.status, w.prov.status ? fromSrc(w.prov.status) : 'derived', w.prov.status?.method ?? (stEst ? 'Derived from milestone dates, some of which are estimated' : 'Derived from the milestone dates on the sheet')),
    P('ETD', w.etd, fromSrc(w.prov.etd), w.prov.etd?.method ?? ''), P('ATD', w.atd, fromSrc(w.prov.atd), w.prov.atd?.method ?? 'Not on sheet'),
    P('ETA', w.eta, fromSrc(w.prov.eta), w.prov.eta?.method ?? 'Not available'), P('ATA', w.ata, fromSrc(w.prov.ata), w.prov.ata?.method ?? 'Not available'),
    P('Quantity', w.qty, 'sheet', sheetM), P('Containers', `${nC} × ${w.ctype ?? '—'}`, 'sheet', sheetM), P('Container numbers', w.containerList.length ? `${w.containerList.length} on sheet, all ISO 6346 checked` : null, 'sheet', `${sheetM}; check digit verified on import`),
    P('Model', w.model ?? w.veh, w.model ? 'derived' : 'sheet', w.model ? `Vehicle text "${w.veh ?? ''}" mapped to model family` : sheetM),
    P('Line / vessel / voyage', [w.line, w.vessel, w.voyage].filter(Boolean).join(' · ') || null, 'sheet', w.vslRaw ? `${sheetM}; vessel column "${w.vslRaw}" split into vessel and voyage` : sheetM),
    P('Booking / BL', [w.booking, w.bl].filter(Boolean).join(' · ') || null, w.prov.bl?.source === 'erp' ? 'erp' : 'sheet', w.prov.bl?.method ?? sheetM),
    ...(party ? [P(party.toOrder ? 'Buyer / notify' : 'Consignee', party.name, 'erp', 'Links job file')] : []),
    ...(erp?.billed ? [P('Freight & charges billed', `INR ${Math.round(erp.billed.inr).toLocaleString('en-IN')}`, 'erp', `Links job file · ${erp.billed.invoices.length} invoice${erp.billed.invoices.length === 1 ? '' : 's'}${erp.billed.allocated ? ' · allocated by container share' : ''}`)] : []),
    P('Milestone dates', `${M.filter(m => m.actual && m.src === 'sheet').length} actual dates`, 'sheet', `${sheetM}; dates normalised to ISO on import`),
    P('Lane distance / typical transit', lane ? `${lane.km.toLocaleString('en-US')} km · ${lane.transit} d` : null, 'reference', lane ? `Sea-route waypoints Nhava Sheva → ${lane.name}${lane.hubName ? ' via ' + lane.hubName : ''}. ${lane.note}` : 'Port of discharge not recognised'),
    P('Weight / volume', w.estKg ? `${Math.round(w.estKg).toLocaleString('en-US')} kg · ${w.estCbm ?? '—'} m³` : null, 'estimated', w.estMethod ?? 'No per-model packing data'),
    P('Container utilisation', w.volUtil != null ? `${Math.round(w.volUtil * 100)}% volume · ${Math.round((w.wtUtil ?? 0) * 100)}% payload` : null, 'estimated', 'Packed volume and weight against the inner dimensions and payload of the container type'),
    P('CO2e', w.co2eKg != null ? `${Math.round(w.co2eKg).toLocaleString('en-US')} kg` : null, 'estimated', w.co2Method ?? 'No weight estimate'),
    ...(w.live ? [P('Carrier tracking', `${w.live.status}${w.live.pod ? ' · ' + w.live.pod : ''}`, 'carrier-live', `${w.live.provider} public tracking for ${w.live.number}, checked ${w.live.fetchedAt.slice(0, 10)}`)] : []),
  ];

  // ---------- KPIs ----------
  const tr = transitOf(w), slip = slipOf(w), co = cutoff(w);
  const tons = (w.estKg ?? 0) / 1000;
  return {
    wo: w.wo, tab: w.tab, status: w.status, statusEst: w.statusEst, model: w.model, veh: w.veh, familyKey: w.family, family: w.family ? ds.families[w.family] ?? null : null, category: w.category, variant: w.variant,
    packState: w.packState, cargo: w.cargo, haz: w.haz, qty: w.qty, nContainers: nC, ctype: w.ctype, teu: w.teu, country: w.country, pod: w.pod, portRaw: w.portRaw, lane,
    polGate: w.polGate, plant: w.plant, agent: w.agent, transporter: w.transporter, consignee: w.consignee, line: w.line, vessel: w.vessel, voyage: w.voyage, booking: w.booking, bl: w.bl, hbl, mbl: erp?.mbl ?? null, erp, party,
    sb: w.sb, sbDate: w.sbDate, ffJob: w.ffJob, po: w.po, lc: w.lc, payStatus: w.payStatus, payBucket: payBucket(w.payStatus), clearance: w.clearance, edoc: w.edoc, edocBucket: edocBucket(w.edoc), remark: w.remark,
    etd: w.etd, atd: w.atd, eta: w.eta, ata: w.ata, doEtd: w.doEtd, curEtd: w.curEtd, gateCutoff: w.gateCutoff, gatedIn: w.gatedIn, prov: w.prov, live: w.live, today: ds.today,
    est: { kg: w.estKg, cbm: w.estCbm, unitKg: w.unitKg, unitCbm: w.unitCbm, volUtil: w.volUtil ?? null, wtUtil: w.wtUtil ?? null, box: w.box ?? null, method: w.estMethod ?? null },
    kpi: {
      transit: { days: tr.days, est: tr.est, laneMed: laneB && laneB.transitSheet.n >= 3 ? laneB.transitSheet.med : null, laneN: laneB?.transitSheet.n ?? 0, typical: lane?.transit ?? null },
      slip: { days: slip, planned: w.doEtd, current: w.curEtd, laneMed: laneB?.slip.med ?? null },
      cutoff: { status: co, days: days(w.gateCutoff, w.gatedIn), laneOnTimePct: laneB?.cutoffOnTimePct ?? null },
      co2: { kg: w.co2eKg, perTeu: co2PerTeu(w), perUnit: w.co2eKg && qty ? w.co2eKg / qty : null, laneAvgPerTeu: laneB?.co2PerTeuAvg ?? null, laneAvgKg: laneB?.co2AvgKg ?? null, laneN: laneB?.co2N ?? 0,
        allAvgPerTeu: B.all.co2PerTeuAvg, distanceKm: w.distanceKm, tkm: w.distanceKm && tons ? tons * w.distanceKm : null, method: w.co2Method ?? null, factors: ds.co2 },
    },
    legs: LEGS.map(g => ({ key: g.key, label: g.label, days: legsOf(w)[g.key], lane: laneB?.legs[g.key] ?? null, line: lineB?.legs[g.key] ?? null })),
    bench: { lane: slimBench(laneB), line: slimBench(lineB), all: slimBench(B.all), buffer: B.buffer, charges: B.charges },
    milestones: M, stages, progress, seaProgress: sea, containers, plan, docs, provenance,
    corrections: B.corrections.get(w.wo) ?? [],
    buffer, charges, chargeTotals: { total: sum(charges.map(c => c.total)), payable: sum(charges.map(c => c.payable)), detentionDays: sum(charges.map(c => c.detentionDays)) },
    pending: ['Incoterms', 'HS code', 'Cargo invoice value'],
  };
}
export type WOFileData = ReturnType<typeof woFile>;

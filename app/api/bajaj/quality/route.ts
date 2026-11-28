import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import type { WO } from '@/lib/bajaj/store';
import { filterWOs, parseFilters, pageOf } from '@/lib/bajaj/query';

/* eslint-disable @typescript-eslint/no-explicit-any */
// human labels for importer field keys, grouped the way the work-order sheet is read
const F: Record<string, [string, string]> = {
  wo: ['Work order number', 'References'], booking: ['Booking number', 'References'], bl: ['BL number', 'References'], ffJob: ['Forwarder job', 'References'], po: ['Purchase order', 'References'], sb: ['Shipping bill', 'References'], lc: ['Letter of credit', 'References'],
  line: ['Shipping line', 'Shipment'], vessel: ['Vessel', 'Shipment'], voyage: ['Voyage', 'Shipment'], port: ['Port of discharge', 'Shipment'], country: ['Destination country', 'Shipment'], qty: ['Quantity', 'Shipment'], cont: ['Container count', 'Shipment'], containers: ['Container numbers', 'Shipment'],
  ctype: ['Container size', 'Shipment'], cargo: ['Cargo type', 'Shipment'], 'cargo type': ['Cargo type', 'Shipment'], haz: ['Hazardous flag', 'Shipment'], plant: ['Plant', 'Parties'], agent: ['Forwarding agent', 'Parties'], transporter: ['Transporter', 'Parties'], consignee: ['Consignee code', 'Parties'],
  doGiven: ['D/O given', 'Milestones'], pickup: ['Pick-up', 'Milestones'], dispatch: ['Dispatch', 'Milestones'], reported: ['Reported at Nhava Sheva', 'Milestones'], gatedIn: ['Gated in', 'Milestones'], si: ['SI submitted', 'Milestones'], vgm: ['VGM submitted', 'Milestones'], sob: ['Shipped on board', 'Milestones'],
  blDate: ['BL date', 'Documents'], blHandover: ['BL handover', 'Documents'], sbDate: ['Shipping bill date', 'Documents'], lcDate: ['LC date', 'Documents'], courier: ['Courier dispatch', 'Documents'], clearance: ['Clearance status', 'Documents'], payStatus: ['Payment status', 'Documents'], edoc: ['E-documents', 'Documents'], hbl: ['House BL', 'Documents'],
  stuffing: ['Stuffing date', 'Schedule'], gateOpen: ['Gate open', 'Schedule'], gateCutoff: ['Gate cut-off', 'Schedule'], siCutoff: ['SI cut-off', 'Schedule'], doEtd: ['ETD on D/O', 'Schedule'], curEtd: ['Current ETD', 'Schedule'], etaSheet: ['ETA on sheet', 'Schedule'],
  remark: ['Remarks', 'Other'], bufferYard: ['Buffer yard', 'Other'], openOrder: ['Open order', 'Other'], veh: ['Vehicle description', 'Shipment'],
  'wo(row skipped)': ['Work order number (row skipped)', 'References'], 'port(unknown)': ['Port of discharge (unknown code)', 'Shipment'], 'port(swapped with country)': ['Port and country swapped', 'Shipment'],
  'live ETA (later voyage of container)': ['Carrier ETA belonging to a later voyage', 'Carrier tracking'],
};
const BUF: Record<string, string> = { stuffing: 'Stuffing', pickup: 'Pick-up', reported: 'Reported', actualEtd: 'Actual ETD', portCut: 'Port cut-off', etd: 'ETD', stuffed: 'Stuffed', actualGateOpen: 'Actual gate open', gateOpen: 'Gate open', cont: 'Container count', gateIn: 'Gate in' };
const words = (k: string) => { const s = k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_()]/g, ' ').trim().toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
function fieldLabel(k: string): { label: string; group: string } {
  if (k.startsWith('buffer ')) { const f = k.slice(7); return { label: BUF[f] ?? words(f), group: 'Buffer sheet' }; }
  const x = F[k]; return x ? { label: x[0], group: x[1] } : { label: words(k), group: 'Other' };
}
// fields measured live on the filtered work orders
const LIVE: [string, (w: WO) => unknown][] = [
  ['booking', w => w.booking], ['bl', w => w.bl], ['ffJob', w => w.ffJob], ['po', w => w.po], ['sb', w => w.sb],
  ['line', w => w.line], ['vessel', w => w.vessel], ['voyage', w => w.voyage], ['port', w => w.pod], ['qty', w => w.qty || null], ['containers', w => w.containerList.length || null], ['ctype', w => w.ctype], ['cargo', w => w.cargo],
  ['plant', w => w.plant], ['agent', w => w.agent], ['transporter', w => w.transporter], ['consignee', w => w.consignee],
  ['stuffing', w => w.stuffing], ['gateOpen', w => w.gateOpen], ['gateCutoff', w => w.gateCutoff], ['siCutoff', w => w.siCutoff], ['doEtd', w => w.doEtd], ['curEtd', w => w.curEtd], ['etaSheet', w => w.etaSheet],
  ['doGiven', w => w.doGiven], ['pickup', w => w.pickup], ['dispatch', w => w.dispatch], ['reported', w => w.reported], ['gatedIn', w => w.gatedIn], ['si', w => w.si], ['vgm', w => w.vgm], ['sob', w => w.sob],
  ['blDate', w => w.blDate], ['blHandover', w => w.blHandover], ['sbDate', w => w.sbDate], ['payStatus', w => w.payStatus], ['clearance', w => w.clearance],
];
const GROUP_ORDER = ['References', 'Shipment', 'Parties', 'Schedule', 'Milestones', 'Documents', 'Buffer sheet', 'Carrier tracking', 'Other'];

/** GET /api/bajaj/quality?<global filters>&cp&rp — import checks (whole import) + field completeness (current filters) */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, ds = g.ds, q = ds.quality as Record<string, any>;
  const f = parseFilters(sp); delete f.q; delete f.flag;
  const l = filterWOs(ds, f);
  const tabs = [...new Set(ds.workOrders.map(w => w.tab))];
  const byTab = new Map(tabs.map(t => [t, l.filter(w => w.tab === t)]));
  const pct = (xs: WO[], get: (w: WO) => unknown) => (xs.length ? xs.filter(w => { const v = get(w); return v != null && v !== ''; }).length / xs.length : null);
  const completeness = LIVE.map(([k, get]) => ({ key: k, ...fieldLabel(k), all: pct(l, get), tabs: Object.fromEntries(tabs.map(t => [t, pct(byTab.get(t)!, get)])) }))
    .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  const list = (o: Record<string, number> | undefined, kind: string) => Object.entries(o ?? {}).map(([k, n]) => {
    const ex = ((q.examples?.[k] ?? []) as { wo: string; raw: string; kind: string; value: string | null }[]).find(e => e.kind === kind) ?? null;
    return { key: k, ...fieldLabel(k), n, example: ex ? { wo: ex.wo, raw: ex.raw, value: ex.value } : null };
  }).sort((a, b) => b.n - a.n);
  const corrected = list(q.corrected, 'corrected'), rejected = list(q.rejected, 'rejected');
  const per = 8;
  return NextResponse.json({
    generatedAt: ds.generatedAt, filtered: l.length, total: ds.workOrders.length, tabs,
    import: { workOrders: q.workOrders, duplicatesMerged: q.duplicatesMerged, containers: q.containers, invalidCheckDigit: q.containersInvalidCheckDigit, bufferRows: q.bufferRows, bufferLinked: q.bufferLinked, chargeRows: q.chargeRows, chargesLinked: q.chargesLinked,
      noPod: q.noPod, unmappedModels: Object.values(q.unmappedModels ?? {}).reduce((s: number, x) => s + Number(x), 0), liveQueried: q.liveQueried },
    eta: [{ label: 'Carrier live', v: q.etaLive ?? 0 }, { label: 'Work-order sheet', v: q.etaSheet ?? 0 }, { label: 'Estimated from lane transit', v: q.etaEstimated ?? 0 }, { label: 'No ETA possible', v: q.etaNone ?? 0 }],
    statusLive: q.statusLive ?? 0,
    rowsPerTab: Object.entries(q.rowsPerTab ?? {}).map(([label, v]) => ({ label, v: Number(v) })).sort((a, b) => b.v - a.v),
    totals: { corrected: corrected.reduce((s, x) => s + x.n, 0), rejected: rejected.reduce((s, x) => s + x.n, 0) },
    corrected: pageOf(corrected, Number(sp.get('cp')) || 1, per), rejected: pageOf(rejected, Number(sp.get('rp')) || 1, per),
    completeness,
  });
}

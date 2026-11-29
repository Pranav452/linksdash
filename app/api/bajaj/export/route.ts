import { NextRequest, NextResponse } from 'next/server';
import type { Workbook, Worksheet } from 'exceljs';
import { guard } from '@/lib/bajaj/store';
import { isOrderParty } from '@/lib/bajaj/names';
import type { Dataset, WO } from '@/lib/bajaj/store';
import { filterWOs, parseFilters, ctrs, cutoff, gridRow, sortRows, scopeBuffer, etdSlip } from '@/lib/bajaj/query';

const NAVY = 'FF2D3688', RED = 'FFD33A35';
const D = (v: string | null | undefined) => (v ? new Date(v) : null);
type Col = { header: string; key: string; width?: number; fmt?: string };
function sheet(wb: Workbook, name: string, cols: Col[], rows: Record<string, unknown>[]) {
  const ws: Worksheet = wb.addWorksheet(name);
  ws.columns = cols.map(c => ({ header: c.header, key: c.key, width: c.width ?? 14, style: c.fmt ? { numFmt: c.fmt } : {} }));
  rows.forEach(r => ws.addRow(r));
  const h = ws.getRow(1); h.height = 22; h.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }; c.border = { bottom: { style: 'thin', color: { argb: RED } } }; });
  ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
}
const dt = 'dd-mmm-yyyy';
const MS = ['wo', 'doGiven', 'gateOpen', 'pickup', 'dispatch', 'reported', 'gatedIn', 'gateCutoff', 'siCutoff', 'si', 'vgm', 'sob', 'blDate', 'blHandover', 'courier'];
const MS_H: Record<string, string> = { wo: 'WO', doGiven: 'D/O given', gateOpen: 'Gate open', pickup: 'Pick-up', dispatch: 'Dispatch', reported: 'Reported NSA', gatedIn: 'Gated in', gateCutoff: 'Gate cut-off', siCutoff: 'SI cut-off', si: 'SI submitted', vgm: 'VGM submitted', sob: 'SOB', blDate: 'BL date', blHandover: 'BL handover', courier: 'Courier' };
const SECTIONS: Record<string, { sheet: string; cols: Col[] }> = {
  wos: { sheet: 'Work orders', cols: [
    { header: 'WO', key: 'wo', width: 13 }, { header: 'Business line', key: 'tab', width: 20 }, { header: 'Model', key: 'model', width: 22 }, { header: 'Vehicle (sheet)', key: 'veh', width: 26 }, { header: 'Qty', key: 'qty', fmt: '#,##0' },
    { header: 'Containers', key: 'cont', fmt: '#,##0' }, { header: 'Size', key: 'ctype' }, { header: 'TEU', key: 'teu' }, { header: 'Cargo type', key: 'cargo' }, { header: 'Plant', key: 'plant' }, { header: 'Country', key: 'country', width: 16 },
    { header: 'POD', key: 'pod', width: 22 }, { header: 'Line', key: 'line' }, { header: 'Vessel', key: 'vessel', width: 24 }, { header: 'Voyage', key: 'voyage' }, { header: 'POL terminal', key: 'gate' }, { header: 'Agent', key: 'agent', width: 16 }, { header: 'Booking', key: 'booking', width: 16 },
    { header: 'Consignee', key: 'consignee', width: 32 }, { header: 'Consignee country', key: 'consigneeCountry', width: 16 }, { header: 'Buyer / notify', key: 'buyer', width: 32 }, { header: 'Links job', key: 'jobs', width: 18 },
    { header: 'BL no', key: 'bl', width: 18 }, { header: 'MBL', key: 'mbl', width: 18 }, { header: 'HBL', key: 'hbl', width: 18 }, { header: 'Freight terms', key: 'terms', width: 14 }, { header: 'Ex-works', key: 'exw', width: 10 },
    { header: 'Freight & charges billed (INR)', key: 'billed', fmt: '#,##0', width: 24 }, { header: 'Billed by container share', key: 'alloc', width: 22 }, { header: 'ETD on D/O', key: 'doEtd', fmt: dt, width: 13 }, { header: 'ETD', key: 'etd', fmt: dt, width: 13 }, { header: 'ETD slip (d)', key: 'slip' }, { header: 'ETD source', key: 'etdSrc', width: 26 }, { header: 'ETA', key: 'eta', fmt: dt, width: 13 }, { header: 'ETA source', key: 'etaSrc', width: 14 }, { header: 'ETA method', key: 'etaMethod', width: 50 },
    { header: 'Status', key: 'status' }, { header: 'Cut-off', key: 'cutoff' }, { header: 'Buffer stays', key: 'buffer' }, { header: 'Detention payable (INR)', key: 'detention', fmt: '#,##0', width: 20 }, { header: 'HAZ', key: 'haz' }, { header: 'Weight est. (kg)', key: 'kg', fmt: '#,##0' }, { header: 'Volume est. (m³)', key: 'cbm', fmt: '#,##0.0' }, { header: 'Weight method', key: 'wm', width: 50 },
    { header: 'Distance (km)', key: 'km', fmt: '#,##0' }, { header: 'CO2e est. (kg)', key: 'co2', fmt: '#,##0' }, { header: 'CO2e method', key: 'cm', width: 60 },
  ] },
  containers: { sheet: 'Containers', cols: [{ header: 'WO', key: 'wo', width: 13 }, { header: 'Container', key: 'no', width: 15 }, { header: 'ISO 6346 check digit', key: 'ok', width: 20 }, { header: 'Size', key: 'ctype' }, { header: 'Line', key: 'line' }, { header: 'Booking', key: 'booking', width: 16 }, { header: 'POD', key: 'pod', width: 22 }] },
  milestones: { sheet: 'Milestones', cols: MS.map(k => ({ header: MS_H[k], key: k, width: 13, fmt: k === 'wo' ? undefined : dt })) },
  buffer: { sheet: 'Buffer yard', cols: [{ header: 'WO', key: 'wo', width: 13 }, { header: 'Line', key: 'line' }, { header: 'Agent', key: 'agent' }, { header: 'Containers', key: 'cont' }, { header: 'Stuffed', key: 'stuffed', fmt: dt }, { header: 'Reported', key: 'reported', fmt: dt }, { header: 'TAT to buffer (d)', key: 'tatBuffer' }, { header: 'TAT to gate open (d)', key: 'tatGateOpen' }, { header: 'Reason group', key: 'reasonGroup', width: 26 }, { header: 'Reason', key: 'reason', width: 60 }] },
  charges: { sheet: 'Detention charges', cols: [{ header: 'WO', key: 'wo', width: 13 }, { header: 'Line', key: 'line' }, { header: 'Agent', key: 'agent' }, { header: 'Free days', key: 'freeDays' }, { header: 'Detention days', key: 'detentionDays' }, { header: 'Per day (INR)', key: 'perDay', fmt: '#,##0.00' }, { header: 'Total (INR)', key: 'total', fmt: '#,##0.00' }, { header: 'Payable (INR)', key: 'payable', fmt: '#,##0.00' }, { header: 'Reason group', key: 'reasonGroup', width: 26 }, { header: 'Reason', key: 'reason', width: 60 }] },
};
const erpCols = (w: WO) => { const e = w.erp; if (!e) return {};
  const order = e.toOrder || isOrderParty(e.consignee?.name), buyer = e.buyer?.name && !isOrderParty(e.buyer.name) ? e.buyer : null;
  return { consignee: order ? 'To order' : e.consignee?.name ?? '', consigneeCountry: order ? buyer?.country ?? '' : e.consignee?.country ?? '', buyer: buyer?.name ?? '', jobs: (e.jobs ?? []).join(', '), mbl: e.mbl ?? '', hbl: w.hbl ?? e.hbl ?? '',
    terms: e.freightTerms ? `Freight ${e.freightTerms.toLowerCase()}` : '', exw: e.exWorks ? 'Yes' : 'No', billed: e.billed?.inr ?? null, alloc: e.billed ? (e.billed.allocated ? 'Yes' : 'No') : '' }; };
const podName = (ds: Dataset, w: WO) => (w.pod ? ds.lanes[w.pod]?.name ?? w.portRaw : w.portRaw);

/**
 * GET /api/bajaj/export?<filters>&q&flag&sort&dir&sections=wos,containers,milestones,buffer,charges — Bajaj-scoped workbook
 * GET /api/bajaj/export?<filters>&preview=1 — row counts + column headers per section for the current filters
 */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, ds = g.ds, f = parseFilters(sp);
  const fl = filterWOs(ds, f), byNo = new Map(fl.map(w => [w.wo, w]));
  const list = sortRows(fl.map(w => gridRow(ds, w)), sp.get('sort'), sp.get('dir')).map(r => byNo.get(r.wo)!);
  const sc = scopeBuffer(ds, f);
  const scopedBuf = f.q || f.flag ? (() => { const s = new Set(list.map(w => w.wo)); return { buffer: sc.buffer.filter(b => s.has(b.wo)), charges: sc.charges.filter(c => s.has(c.wo)) }; })() : sc;
  if (sp.get('preview') === '1') {
    const counts: Record<string, number> = { wos: list.length, containers: list.reduce((s, w) => s + w.containerList.length, 0), milestones: list.length, buffer: scopedBuf.buffer.length, charges: scopedBuf.charges.length };
    return NextResponse.json({ sections: Object.fromEntries(Object.entries(SECTIONS).map(([k, s]) => [k, { sheet: s.sheet, rows: counts[k], cols: s.cols.map(c => c.header) }])), today: ds.today });
  }
  const sections = (sp.get('sections') ?? 'wos,containers,milestones').split(',').filter(s => SECTIONS[s]);
  const ExcelJS = (await import('exceljs')).default;
  const wb: Workbook = new ExcelJS.Workbook(); wb.creator = 'Links'; wb.created = new Date();
  const rows: Record<string, () => Record<string, unknown>[]> = {
    wos: () => list.map(w => { const r = gridRow(ds, w); return { wo: w.wo, tab: w.tab, model: w.model, veh: w.veh, qty: w.qty, cont: ctrs(w), ctype: w.ctype, teu: w.teu, cargo: w.cargo, plant: w.plant, country: w.country, pod: podName(ds, w), line: w.line, vessel: w.vessel, voyage: w.voyage,
      gate: w.polGate, agent: w.agent, booking: w.booking, bl: w.bl, ...erpCols(w), doEtd: D(w.doEtd), etd: D(w.etd), slip: etdSlip(w), etdSrc: w.prov.etd?.method ?? '', eta: D(w.eta), etaSrc: w.prov.eta?.source ?? '', etaMethod: w.prov.eta?.method ?? '', status: w.status, cutoff: cutoff(w), buffer: r.buffer || null, detention: r.detention,
      haz: w.haz == null ? '' : w.haz ? 'YES' : 'NO', kg: w.estKg, cbm: w.estCbm, wm: w.estMethod ?? '', km: w.distanceKm, co2: w.co2eKg, cm: w.co2Method ?? '' }; }),
    containers: () => list.flatMap(w => w.containerList.map(c => ({ wo: w.wo, no: c.no, ok: c.valid ? 'Valid' : 'Invalid', ctype: w.ctype, line: w.line, booking: w.booking, pod: podName(ds, w) }))),
    milestones: () => list.map(w => Object.fromEntries(MS.map(k => [k, k === 'wo' ? w.wo : D((w as unknown as Record<string, string | null>)[k])]))),
    buffer: () => scopedBuf.buffer.map(b => ({ ...b, stuffed: D(b.stuffed), reported: D(b.reported) })),
    charges: () => scopedBuf.charges.map(c => ({ ...c })),
  };
  sections.forEach(s => sheet(wb, SECTIONS[s].sheet, SECTIONS[s].cols, rows[s]()));
  if (!wb.worksheets.length) sheet(wb, 'Work orders', SECTIONS.wos.cols, []);
  const buf = await wb.xlsx.writeBuffer();
  const name = `Bajaj_Auto_${sp.get('title') || 'Work_orders'}_${ds.today}.xlsx`.replace(/[^\w.-]+/g, '_');
  const main = sections[0] === 'buffer' ? scopedBuf.buffer.length : sections[0] === 'charges' ? scopedBuf.charges.length : sections[0] === 'containers' ? list.reduce((s, w) => s + w.containerList.length, 0) : list.length;
  return new Response(new Uint8Array(buf as ArrayBuffer), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}"`, 'X-Row-Count': String(main), 'X-File-Name': name } });
}

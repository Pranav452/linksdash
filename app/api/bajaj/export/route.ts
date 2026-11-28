import { NextRequest, NextResponse } from 'next/server';
import type { Workbook, Worksheet } from 'exceljs';
import { guard } from '@/lib/bajaj/store';
import { filterWOs, parseFilters, ctrs, cutoff } from '@/lib/bajaj/query';

const NAVY = 'FF2D3688', RED = 'FFD33A35';
const D = (v: string | null | undefined) => (v ? new Date(v) : null);
function sheet(wb: Workbook, name: string, cols: { header: string; key: string; width?: number; fmt?: string }[], rows: Record<string, unknown>[]) {
  const ws: Worksheet = wb.addWorksheet(name);
  ws.columns = cols.map(c => ({ header: c.header, key: c.key, width: c.width ?? 14, style: c.fmt ? { numFmt: c.fmt } : {} }));
  rows.forEach(r => ws.addRow(r));
  const h = ws.getRow(1); h.height = 22; h.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }; c.border = { bottom: { style: 'thin', color: { argb: RED } } }; });
  ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
}
const dt = 'dd-mmm-yyyy';
/** GET /api/bajaj/export?<filters>&sections=wos,containers,milestones,buffer,charges — Bajaj-scoped workbook */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, ds = g.ds, list = filterWOs(ds, parseFilters(sp));
  const sections = (sp.get('sections') ?? 'wos,containers,milestones').split(',');
  const ExcelJS = (await import('exceljs')).default;
  const wb: Workbook = new ExcelJS.Workbook(); wb.creator = 'Links'; wb.created = new Date();
  const set = new Set(list.map(w => w.wo));
  if (sections.includes('wos')) sheet(wb, 'Work orders', [
    { header: 'WO', key: 'wo', width: 13 }, { header: 'Business line', key: 'tab', width: 20 }, { header: 'Model', key: 'model', width: 22 }, { header: 'Vehicle (sheet)', key: 'veh', width: 26 }, { header: 'Qty', key: 'qty', fmt: '#,##0' },
    { header: 'Containers', key: 'cont', fmt: '#,##0' }, { header: 'Size', key: 'ctype' }, { header: 'TEU', key: 'teu' }, { header: 'Cargo type', key: 'cargo' }, { header: 'Plant', key: 'plant' }, { header: 'Country', key: 'country', width: 16 },
    { header: 'POD', key: 'pod', width: 22 }, { header: 'Line', key: 'line' }, { header: 'Vessel', key: 'vessel', width: 24 }, { header: 'Voyage', key: 'voyage' }, { header: 'POL terminal', key: 'gate' }, { header: 'Booking', key: 'booking', width: 16 },
    { header: 'BL no', key: 'bl', width: 18 }, { header: 'ETD', key: 'etd', fmt: dt, width: 13 }, { header: 'ETD source', key: 'etdSrc', width: 26 }, { header: 'ETA', key: 'eta', fmt: dt, width: 13 }, { header: 'ETA source', key: 'etaSrc', width: 14 }, { header: 'ETA method', key: 'etaMethod', width: 50 },
    { header: 'Status', key: 'status' }, { header: 'Cut-off', key: 'cutoff' }, { header: 'HAZ', key: 'haz' }, { header: 'Weight est. (kg)', key: 'kg', fmt: '#,##0' }, { header: 'Volume est. (m³)', key: 'cbm', fmt: '#,##0.0' }, { header: 'Weight method', key: 'wm', width: 50 },
    { header: 'Distance (km)', key: 'km', fmt: '#,##0' }, { header: 'CO2e est. (kg)', key: 'co2', fmt: '#,##0' }, { header: 'CO2e method', key: 'cm', width: 60 },
  ], list.map(w => ({ wo: w.wo, tab: w.tab, model: w.model, veh: w.veh, qty: w.qty, cont: ctrs(w), ctype: w.ctype, teu: w.teu, cargo: w.cargo, plant: w.plant, country: w.country, pod: w.pod ? ds.lanes[w.pod]?.name : w.portRaw, line: w.line, vessel: w.vessel, voyage: w.voyage,
    gate: w.polGate, booking: w.booking, bl: w.bl, etd: D(w.etd), etdSrc: w.prov.etd?.method ?? '', eta: D(w.eta), etaSrc: w.prov.eta?.source ?? '', etaMethod: w.prov.eta?.method ?? '', status: w.status, cutoff: cutoff(w), haz: w.haz == null ? '' : w.haz ? 'YES' : 'NO',
    kg: w.estKg, cbm: w.estCbm, wm: w.estMethod ?? '', km: w.distanceKm, co2: w.co2eKg, cm: w.co2Method ?? '' })));
  if (sections.includes('containers')) sheet(wb, 'Containers', [{ header: 'WO', key: 'wo', width: 13 }, { header: 'Container', key: 'no', width: 15 }, { header: 'ISO 6346 check digit', key: 'ok', width: 20 }, { header: 'Size', key: 'ctype' }, { header: 'Line', key: 'line' }, { header: 'Booking', key: 'booking', width: 16 }, { header: 'POD', key: 'pod', width: 22 }],
    list.flatMap(w => w.containerList.map(c => ({ wo: w.wo, no: c.no, ok: c.valid ? 'Valid' : 'Invalid', ctype: w.ctype, line: w.line, booking: w.booking, pod: w.pod ? ds.lanes[w.pod]?.name : w.portRaw }))));
  if (sections.includes('milestones')) sheet(wb, 'Milestones', ['wo', 'doGiven', 'gateOpen', 'pickup', 'dispatch', 'reported', 'gatedIn', 'gateCutoff', 'siCutoff', 'si', 'vgm', 'sob', 'blDate', 'courier'].map(k => ({ header: { wo: 'WO', doGiven: 'D/O given', gateOpen: 'Gate open', pickup: 'Pick-up', dispatch: 'Dispatch', reported: 'Reported NSA', gatedIn: 'Gated in', gateCutoff: 'Gate cut-off', siCutoff: 'SI cut-off', si: 'SI submitted', vgm: 'VGM submitted', sob: 'SOB', blDate: 'BL date', courier: 'Courier' }[k] as string, key: k, width: 13, fmt: k === 'wo' ? undefined : dt })),
    list.map(w => Object.fromEntries(['wo', 'doGiven', 'gateOpen', 'pickup', 'dispatch', 'reported', 'gatedIn', 'gateCutoff', 'siCutoff', 'si', 'vgm', 'sob', 'blDate', 'courier'].map(k => [k, k === 'wo' ? w.wo : D((w as unknown as Record<string, string | null>)[k])]))));
  if (sections.includes('buffer')) sheet(wb, 'Buffer yard', [{ header: 'WO', key: 'wo', width: 13 }, { header: 'Line', key: 'line' }, { header: 'Agent', key: 'agent' }, { header: 'Containers', key: 'cont' }, { header: 'Stuffed', key: 'stuffed', fmt: dt }, { header: 'Reported', key: 'reported', fmt: dt }, { header: 'TAT to buffer (d)', key: 'tatBuffer' }, { header: 'TAT to gate open (d)', key: 'tatGateOpen' }, { header: 'Reason group', key: 'reasonGroup', width: 26 }, { header: 'Reason', key: 'reason', width: 60 }],
    ds.buffer.filter(b => set.has(b.wo)).map(b => ({ ...b, stuffed: D(b.stuffed), reported: D(b.reported) })));
  if (sections.includes('charges')) sheet(wb, 'Detention charges', [{ header: 'WO', key: 'wo', width: 13 }, { header: 'Line', key: 'line' }, { header: 'Agent', key: 'agent' }, { header: 'Free days', key: 'freeDays' }, { header: 'Detention days', key: 'detentionDays' }, { header: 'Per day (INR)', key: 'perDay', fmt: '#,##0.00' }, { header: 'Total (INR)', key: 'total', fmt: '#,##0.00' }, { header: 'Payable (INR)', key: 'payable', fmt: '#,##0.00' }, { header: 'Reason', key: 'reason', width: 60 }],
    ds.charges.filter(c => set.has(c.wo)).map(c => ({ ...c })));
  if (!wb.worksheets.length) sheet(wb, 'Work orders', [{ header: 'WO', key: 'wo' }], []);
  const buf = await wb.xlsx.writeBuffer();
  const name = `Bajaj_Auto_${sp.get('title') || 'Work_orders'}_${ds.today}.xlsx`.replace(/[^\w.-]+/g, '_');
  return new Response(new Uint8Array(buf as ArrayBuffer), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}"`, 'X-Row-Count': String(list.length), 'X-File-Name': name } });
}

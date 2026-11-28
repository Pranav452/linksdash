import { NextRequest, NextResponse } from 'next/server';
import type { Workbook } from 'exceljs';
import { guard, woByNo } from '@/lib/bajaj/store';
import { woFile } from '@/lib/bajaj/woFile';

const NAVY = 'FF2D3688', RED = 'FFD33A35';
const D = (v: string | null | undefined) => (v ? new Date(v) : null);
const dt = 'dd-mmm-yyyy';
function sheet(wb: Workbook, name: string, cols: { header: string; key: string; width?: number; fmt?: string }[], rows: Record<string, unknown>[]) {
  const ws = wb.addWorksheet(name);
  ws.columns = cols.map(c => ({ header: c.header, key: c.key, width: c.width ?? 14, style: c.fmt ? { numFmt: c.fmt } : {} }));
  rows.forEach(r => ws.addRow(r));
  const h = ws.getRow(1); h.height = 22; h.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }; c.border = { bottom: { style: 'thin', color: { argb: RED } } }; });
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  return ws;
}

/** GET /api/bajaj/wo/:wo/export — one-work-order pack: summary, milestones, legs vs benchmarks, containers, buffer, detention, provenance */
export async function GET(req: NextRequest, ctx: { params: Promise<{ wo: string }> }) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const no = decodeURIComponent((await ctx.params).wo).toUpperCase();
  const w = woByNo(no); if (!w) return NextResponse.json({ error: 'Work order not found' }, { status: 404 });
  const f = woFile(g.ds, w);
  const ExcelJS = (await import('exceljs')).default;
  const wb: Workbook = new ExcelJS.Workbook(); wb.creator = 'Links'; wb.created = new Date();
  const S = (k: string, v: unknown, src = 'Sheet') => ({ k, v: v ?? 'Not provided', src });
  const summary = [
    S('Work order', f.wo), S('Business line', f.tab), S('Status', `${f.status}${f.statusEst ? ' (est.)' : ''}`, f.statusEst ? 'Derived' : 'Sheet'), S('Model', f.model ?? f.veh), S('Category / pack', [f.category, f.packState].filter(Boolean).join(' · ')),
    S('Quantity', f.qty), S('Containers', `${f.nContainers} × ${f.ctype ?? '—'}`), S('TEU', f.teu), S('Hazardous', f.haz == null ? null : f.haz ? 'Yes' : 'No'),
    S('Port of loading', `Nhava Sheva${f.polGate ? ' · ' + f.polGate : ''}`), S('Port of discharge', f.lane ? `${f.lane.name} (${f.lane.code})` : f.portRaw), S('Country', f.country),
    S('Shipping line', f.line), S('Vessel / voyage', [f.vessel, f.voyage].filter(Boolean).join(' · ') || null), S('Booking', f.booking), S('BL', f.bl), S('Shipping bill', f.sb), S('FF job', f.ffJob), S('PO', f.po),
    S('ETD', D(f.etd), f.prov.etd?.source ?? ''), S('ATD', D(f.atd), f.prov.atd?.source ?? ''), S('ETA', D(f.eta), f.prov.eta?.source ?? ''), S('ATA', D(f.ata), f.prov.ata?.source ?? ''),
    S('Transit (d)', f.kpi.transit.days, f.kpi.transit.est ? 'Estimated' : 'Sheet'), S('Lane median transit (d)', f.kpi.transit.laneMed ?? f.kpi.transit.typical, f.kpi.transit.laneMed != null ? `Median of ${f.kpi.transit.laneN} sheet ETAs` : 'Published lane reference'),
    S('ETD slip (d)', f.kpi.slip.days, 'Sheet: current ETD − ETD at D/O'), S('Gate cut-off', `${f.kpi.cutoff.status}${f.kpi.cutoff.days != null ? ` (${f.kpi.cutoff.days > 0 ? '+' : ''}${f.kpi.cutoff.days} d)` : ''}`),
    S('Weight est. (kg)', f.est.kg, 'Estimated'), S('Volume est. (m³)', f.est.cbm, 'Estimated'), S('CO2e est. (kg)', f.kpi.co2.kg, 'Estimated'),
    S('Buffer-yard stays', f.buffer.length), S('Detention payable (INR)', f.chargeTotals.payable || null),
    ...f.pending.map(p => ({ k: p, v: 'Awaiting from Bajaj', src: '' })),
  ];
  const ws = sheet(wb, 'Summary', [{ header: 'Field', key: 'k', width: 28 }, { header: 'Value', key: 'v', width: 40 }, { header: 'Source', key: 'src', width: 34 }], summary);
  ws.getColumn('v').eachCell((c, i) => { if (i > 1 && c.value instanceof Date) c.numFmt = dt; });
  sheet(wb, 'Milestones', [{ header: 'Milestone', key: 'label', width: 32 }, { header: 'Group', key: 'group' }, { header: 'Planned', key: 'planned', fmt: dt }, { header: 'Planned basis', key: 'pl', width: 16 }, { header: 'Revised', key: 'revised', fmt: dt }, { header: 'Actual', key: 'actual', fmt: dt }, { header: 'Variance (d)', key: 'variance' }, { header: 'Result', key: 'chip', width: 20 }, { header: 'State', key: 'state' }],
    f.milestones.map(m => ({ ...m, planned: D(m.planned), revised: D(m.revised), actual: D(m.actual), pl: m.plannedLabel ?? '', state: m.state === 'missing' ? 'Not on sheet' : m.state === 'plan' ? 'Plan only' : m.state === 'done' ? (m.actualEst ? 'Done (est.)' : 'Done') : 'Pending' })));
  sheet(wb, 'Turnaround legs', [{ header: 'Leg', key: 'label', width: 34 }, { header: 'This WO (d)', key: 'd' }, { header: 'Lane median (d)', key: 'lm' }, { header: 'Lane n', key: 'ln' }, { header: 'Business-line median (d)', key: 'bm', width: 22 }, { header: 'Business-line n', key: 'bn' }],
    f.legs.map(l => ({ label: l.label, d: l.days, lm: l.lane?.med, ln: l.lane?.n, bm: l.line?.med, bn: l.line?.n })));
  sheet(wb, 'Containers', [{ header: '#', key: 'n', width: 5 }, { header: 'Container', key: 'no', width: 16 }, { header: 'ISO 6346 check digit', key: 'ok', width: 20 }, { header: 'Type', key: 'ctype' }, { header: 'TEU', key: 'teu' }, { header: 'Units est.', key: 'unitsEst' }, { header: 'Weight est. (kg)', key: 'kgEst', fmt: '#,##0' }],
    f.containers.map(c => ({ ...c, n: c.i + 1, no: c.no ?? 'Not on sheet', ok: c.valid == null ? '' : c.valid ? 'Valid' : 'Invalid' })));
  if (f.buffer.length) sheet(wb, 'Buffer yard', [{ header: 'Reason group', key: 'reasonGroup', width: 26 }, { header: 'Reason', key: 'reason', width: 60 }, { header: 'Stuffed', key: 'stuffed', fmt: dt }, { header: 'Reported', key: 'reported', fmt: dt }, { header: 'Gate open (plan)', key: 'gateOpen', fmt: dt }, { header: 'Gate open (actual)', key: 'actualGateOpen', fmt: dt }, { header: 'ETD (plan)', key: 'etd', fmt: dt }, { header: 'ETD (actual)', key: 'actualEtd', fmt: dt }, { header: 'TAT to buffer (d)', key: 'tatBuffer' }, { header: 'TAT to gate open (d)', key: 'tatGateOpen' }],
    f.buffer.map(b => ({ ...b, stuffed: D(b.stuffed), reported: D(b.reported), gateOpen: D(b.gateOpen), actualGateOpen: D(b.actualGateOpen), etd: D(b.etd), actualEtd: D(b.actualEtd) })));
  if (f.charges.length) sheet(wb, 'Detention charges', [{ header: 'Reason', key: 'reason', width: 60 }, { header: 'Gate in', key: 'gateIn', fmt: dt }, { header: 'Total days', key: 'totalDays' }, { header: 'Free days', key: 'freeDays' }, { header: 'Detention days', key: 'detentionDays' }, { header: 'Per day (INR)', key: 'perDay', fmt: '#,##0.00' }, { header: 'Total (INR)', key: 'total', fmt: '#,##0.00' }, { header: 'Payable (INR)', key: 'payable', fmt: '#,##0.00' }],
    f.charges.map(c => ({ ...c, gateIn: D(c.gateIn) })));
  sheet(wb, 'Provenance', [{ header: 'Field', key: 'field', width: 28 }, { header: 'Value', key: 'value', width: 36 }, { header: 'Source', key: 'source', width: 14 }, { header: 'Method', key: 'method', width: 90 }], f.provenance);
  const buf = await wb.xlsx.writeBuffer();
  const name = `Bajaj_Auto_WO_${f.wo}_${g.ds.today}.xlsx`.replace(/[^\w.-]+/g, '_');
  return new Response(new Uint8Array(buf as ArrayBuffer), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}"`, 'X-Row-Count': '1', 'X-File-Name': name } });
}

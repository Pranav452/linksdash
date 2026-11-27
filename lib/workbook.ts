import fs from 'node:fs';
import path from 'node:path';
import type { Workbook, Worksheet } from 'exceljs';
import { Shipment, NOW, laneOf, PORTS } from './data';
import { ataOf, chargesOf } from './erp';
import { COLUMNS, COL_BY_ID, ColDef } from './columns';
import { transitDays, delayDays, GF } from './query';
import { analytics } from './analytics';
import type { Session } from './scope';

const NAVY = 'FF2D3688', RED = 'FFD33A35', ICE = 'FFF3F5FA', LINE = 'FFE3E7F1';
const FMT: Record<string, string> = { date: 'dd-mmm-yyyy', int: '#,##0', num1: '#,##0.0', eur: '€#,##0.00', pct: '0.0%' };
const d = (v: string | null) => (v ? new Date(v) : null);
export function cell(s: Shipment, id: string): string | number | Date | null {
  switch (id) {
    case 'group': return s.clientGroup; case 'pol': return s.origin; case 'pod': return s.dest; case 'lane': return laneOf(s); case 'hub': return s.hub ?? '';
    case 'vessel': return `${s.vessel} ${s.voyage}`.trim(); case 'etd': return d(s.etd); case 'atd': return d(s.atd); case 'eta': return d(s.eta); case 'ata': return d(ataOf(s));
    case 'transit': { const t = transitDays(s); return t == null ? null : Math.round(t * 10) / 10; } case 'delay': { const t = delayDays(s); return t == null ? null : Math.round(t * 10) / 10; }
    case 'containers': return s.containers.length; case 'size': return s.containers.map(c => c.type).filter((x, i, a) => a.indexOf(x) === i).join(', ');
    case 'weight': return s.weightKg; case 'volume': return s.volumeCbm; case 'margin': return s.revenue - s.cost; case 'marginPct': return s.revenue ? (s.revenue - s.cost) / s.revenue : null;
    case 'co2': return s.co2eKg;
    default: return (s as unknown as Record<string, string | number>)[id] ?? null;
  }
}
function header(ws: Worksheet, row = 1) {
  const r = ws.getRow(row); r.height = 22;
  r.eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }; c.alignment = { vertical: 'middle' }; c.border = { bottom: { style: 'thin', color: { argb: RED } } }; });
}
function table(ws: Worksheet, cols: { header: string; key: string; width: number; fmt?: string }[], rows: Record<string, unknown>[], totals?: Record<string, 'sum' | 'avg'>) {
  ws.columns = cols.map(c => ({ header: c.header, key: c.key, width: c.width, style: c.fmt ? { numFmt: c.fmt } : {} }));
  rows.forEach(r => ws.addRow(r));
  header(ws); ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  if (totals && rows.length) {
    const n = rows.length + 1, tr = ws.addRow({});
    tr.getCell(1).value = 'Total'; tr.font = { bold: true };
    cols.forEach((c, i) => { const fn = totals[c.key]; if (fn) { const L = ws.getColumn(i + 1).letter; tr.getCell(i + 1).value = { formula: `${fn === 'sum' ? 'SUBTOTAL(109' : 'SUBTOTAL(101'},${L}2:${L}${n})` }; tr.getCell(i + 1).numFmt = c.fmt ?? '#,##0'; } });
    tr.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ICE } }; c.border = { top: { style: 'thin', color: { argb: NAVY } } }; });
  }
}
const colFmt = (c: ColDef) => FMT[c.type];

export interface ExportReq { gf: GF; ses: Session; list: Shipment[]; columns: string[]; sections: string[]; summary: boolean; title: string; scopeLabel: string; filtersLabel: string[] }
export async function buildXlsx(x: ExportReq) {
  const ExcelJS = (await import('exceljs')).default;
  const wb: Workbook = new ExcelJS.Workbook(); wb.creator = 'Links'; wb.created = new Date();
  if (x.summary) {
    const ws = wb.addWorksheet('Summary', { properties: { tabColor: { argb: RED } }, views: [{ showGridLines: false }] });
    ws.getColumn(1).width = 4; ws.getColumn(2).width = 30; ws.getColumn(3).width = 46;
    try { const img = wb.addImage({ buffer: fs.readFileSync(path.join(process.cwd(), 'public', 'linkslogo.png')) as unknown as ArrayBuffer, extension: 'png' }); ws.addImage(img, { tl: { col: 1, row: 0.4 }, ext: { width: 150, height: 61 } }); } catch { /* logo optional */ }
    ws.getRow(5).values = ['', x.title]; ws.getCell('B5').font = { name: 'Georgia', bold: true, size: 18, color: { argb: 'FF161C46' } };
    ws.getRow(6).values = ['', `Generated ${new Date().toISOString().replace('T', ' ').slice(0, 16)} UTC · data as of ${NOW.toISOString().slice(0, 10)}`]; ws.getCell('B6').font = { color: { argb: 'FF7A84A8' } };
    let r = 8;
    const kv = (k: string, v: string | number, fmt?: string) => { ws.getCell(`B${r}`).value = k; ws.getCell(`B${r}`).font = { color: { argb: 'FF7A84A8' } }; const c = ws.getCell(`C${r}`); c.value = v; c.font = { bold: true }; if (fmt) c.numFmt = fmt; c.alignment = { horizontal: 'left' }; r++; };
    const sec = (t: string) => { r++; ws.getCell(`B${r}`).value = t.toUpperCase(); ws.getCell(`B${r}`).font = { bold: true, color: { argb: RED } }; r++; };
    sec('Scope'); kv('Prepared for', x.scopeLabel); x.filtersLabel.forEach(f => { const [k, ...v] = f.split(': '); kv(k, v.join(': ')); });
    kv('Generated by', `${x.ses.user} (${x.ses.role}${x.ses.impersonating ? ', viewing as client' : ''})`);
    const l = x.list, rev = l.reduce((a, s) => a + s.revenue, 0), cost = l.reduce((a, s) => a + s.cost, 0);
    const ot = l.filter(s => delayDays(s) != null);
    sec('Totals'); kv('Shipments', l.length, '#,##0'); kv('Containers', l.reduce((a, s) => a + s.containers.length, 0), '#,##0'); kv('TEU', l.reduce((a, s) => a + s.teu, 0), '#,##0');
    kv('Gross weight (t)', l.reduce((a, s) => a + s.weightKg, 0) / 1000, '#,##0.0'); kv('Revenue (EUR)', rev, '€#,##0'); kv('Profit (EUR)', rev - cost, '€#,##0'); kv('Margin', rev ? (rev - cost) / rev : 0, '0.0%');
    kv('On-time arrival (ATA ≤ ETA+1d)', ot.length ? ot.filter(s => delayDays(s)! <= 1).length / ot.length : 0, '0.0%'); kv('CO2e (t)', l.reduce((a, s) => a + s.co2eKg, 0) / 1000, '#,##0.0');
    sec('Sheets in this workbook'); x.sections.forEach(s => kv(s, s === 'Shipments' ? `${l.length} rows · ${x.columns.length} columns` : 'see tab'));
    ws.getCell(`B${r + 1}`).value = 'Links · freight analytics'; ws.getCell(`B${r + 1}`).font = { italic: true, color: { argb: 'FF7A84A8' } };
  }
  if (x.sections.includes('Shipments')) {
    const cols = x.columns.map(id => COL_BY_ID[id]).filter(Boolean);
    const ws = wb.addWorksheet('Shipments');
    table(ws, cols.map(c => ({ header: c.label, key: c.id, width: c.width, fmt: colFmt(c) })), x.list.map(s => Object.fromEntries(cols.map(c => [c.id, cell(s, c.id)]))),
      Object.fromEntries(cols.filter(c => ['teu', 'weight', 'volume', 'revenue', 'cost', 'margin', 'co2', 'containers'].includes(c.id)).map(c => [c.id, 'sum' as const]).concat(cols.filter(c => ['transit', 'delay'].includes(c.id)).map(c => [c.id, 'avg' as const]))));
    const di = cols.findIndex(c => c.id === 'delay');
    if (di >= 0 && x.list.length) { const L = ws.getColumn(di + 1).letter; ws.addConditionalFormatting({ ref: `${L}2:${L}${x.list.length + 1}`, rules: [{ type: 'cellIs', operator: 'greaterThan', formulae: ['1'], priority: 1, style: { fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FFFBE7E6' } }, font: { color: { argb: RED }, bold: true } } }, { type: 'cellIs', operator: 'lessThan', formulae: ['1.01'], priority: 2, style: { font: { color: { argb: 'FF2E8B6E' } } } }] }); }
  }
  if (x.sections.includes('Containers')) {
    const ws = wb.addWorksheet('Containers');
    table(ws, [{ header: 'Job no', key: 'job', width: 16 }, { header: 'Container no (CONTMAWB)', key: 'no', width: 18 }, { header: 'Cont. size', key: 'type', width: 10 }, { header: 'Gross wt (kg)', key: 'kg', width: 13, fmt: '#,##0' }, { header: 'Liner', key: 'carrier', width: 16 }, { header: 'Vessel', key: 'vessel', width: 22 }, { header: 'POL', key: 'pol', width: 8 }, { header: 'POD', key: 'pod', width: 8 }, { header: 'Status', key: 'status', width: 12 }],
      x.list.flatMap(s => s.containers.map(c => ({ job: s.job, no: c.no, type: c.type, kg: c.weightKg, carrier: s.carrier, vessel: `${s.vessel} ${s.voyage}`, pol: s.origin, pod: s.dest, status: s.status }))), { kg: 'sum' });
  }
  if (x.sections.includes('Milestones')) {
    const ws = wb.addWorksheet('Milestones');
    table(ws, [{ header: 'Job no', key: 'job', width: 16 }, { header: 'Milestone', key: 'label', width: 26 }, { header: 'Date', key: 'date', width: 13, fmt: FMT.date }, { header: 'Actual / planned', key: 'done', width: 15 }, { header: 'Client', key: 'client', width: 26 }],
      x.list.flatMap(s => s.events.map(e => ({ job: s.job, label: e.label, date: new Date(e.date), done: e.done ? 'Actual' : 'Planned', client: s.client }))));
  }
  if (x.sections.includes('Financials')) {
    const ws = wb.addWorksheet('Financials');
    table(ws, [{ header: 'Job no', key: 'job', width: 16 }, { header: 'Client', key: 'client', width: 26 }, { header: 'Charge', key: 'name', width: 20 }, { header: 'Sell (EUR)', key: 'sell', width: 13, fmt: FMT.eur }, { header: 'Buy (EUR)', key: 'buy', width: 13, fmt: FMT.eur }, { header: 'Margin (EUR)', key: 'margin', width: 13, fmt: FMT.eur }],
      x.list.flatMap(s => chargesOf(s).map(c => ({ job: s.job, client: s.client, ...c }))), { sell: 'sum', buy: 'sum', margin: 'sum' });
  }
  if (x.sections.includes('CO2')) {
    const ws = wb.addWorksheet('CO2');
    table(ws, [{ header: 'Job no', key: 'job', width: 16 }, { header: 'Client', key: 'client', width: 26 }, { header: 'Mode', key: 'mode', width: 8 }, { header: 'Lane', key: 'lane', width: 16 }, { header: 'Distance (km)', key: 'km', width: 13, fmt: '#,##0' }, { header: 'Weight (kg)', key: 'kg', width: 12, fmt: '#,##0' }, { header: 't-km', key: 'tkm', width: 12, fmt: '#,##0' }, { header: 'CO2e (kg)', key: 'co2', width: 12, fmt: '#,##0' }],
      x.list.map(s => ({ job: s.job, client: s.client, mode: s.mode, lane: laneOf(s), km: s.distanceKm, kg: s.weightKg, tkm: (s.weightKg / 1000) * s.distanceKm, co2: s.co2eKg })), { km: 'sum', kg: 'sum', tkm: 'sum', co2: 'sum' });
  }
  if (x.sections.includes('Liner performance')) {
    const ws = wb.addWorksheet('Liner performance');
    const a = analytics('liners', x.gf) as { carriers: Record<string, string | number | null>[] };
    table(ws, [{ header: 'Liner / airline', key: 'carrier', width: 20 }, { header: 'Mode', key: 'mode', width: 8 }, { header: 'Shipments', key: 'n', width: 11, fmt: '#,##0' }, { header: 'TEU', key: 'teu', width: 8, fmt: '#,##0' }, { header: 'Avg transit (d)', key: 'transit', width: 14, fmt: '#,##0.0' }, { header: 'On-time %', key: 'onTimeP', width: 11, fmt: '0.0%' }, { header: 'Late', key: 'late', width: 8 }, { header: 'Avg delay (d)', key: 'avgDelay', width: 13, fmt: '#,##0.0' }, { header: 'Transshipped', key: 'ts', width: 13 }, { header: 'Rolled', key: 'rolled', width: 8 }],
      a.carriers.map(c => ({ ...c, onTimeP: c.onTime == null ? null : Number(c.onTime) / 100 })), { n: 'sum', teu: 'sum', late: 'sum' });
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
export function buildCsv(list: Shipment[], columns: string[]) {
  const cols = columns.map(id => COL_BY_ID[id]).filter(Boolean);
  const esc = (v: unknown) => { const s = v instanceof Date ? v.toISOString().slice(0, 10) : v == null ? '' : String(v); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '﻿' + [cols.map(c => c.label).join(','), ...list.map(s => cols.map(c => esc(cell(s, c.id))).join(','))].join('\r\n');
}
export { COLUMNS, PORTS };

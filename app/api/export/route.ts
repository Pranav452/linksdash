import { NextRequest } from 'next/server';
import { filter, parseFilters } from '@/lib/query';
import { PORTS, sleep, Shipment } from '@/lib/data';

const COLS: [string, (s: Shipment) => string | number][] = [
  ['Job', s => s.job], ['Client', s => s.client], ['Shipper', s => s.shipper], ['Consignee', s => s.consignee], ['Mode', s => s.mode], ['Load', s => s.load],
  ['POL', s => s.origin], ['POL name', s => PORTS[s.origin].name], ['POD', s => s.dest], ['POD name', s => PORTS[s.dest].name], ['Via hub', s => s.hub ?? ''],
  ['Carrier', s => s.carrier], ['Vessel / flight', s => s.vessel], ['Voyage', s => s.voyage], ['Containers', s => s.containers.map(c => c.no).join('; ')],
  ['TEU', s => s.teu], ['Gross weight kg', s => s.weightKg], ['Volume cbm', s => s.volumeCbm], ['Incoterm', s => s.incoterm],
  ['ETD', s => s.etd.slice(0, 10)], ['ATD', s => s.atd?.slice(0, 10) ?? ''], ['ETA', s => s.eta.slice(0, 10)], ['ATA', s => s.ata?.slice(0, 10) ?? ''],
  ['Status', s => s.status], ['Revenue EUR', s => s.revenue], ['Cost EUR', s => s.cost], ['Margin EUR', s => s.revenue - s.cost], ['Distance km', s => s.distanceKm], ['CO2e kg', s => s.co2eKg],
];

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const list = filter(parseFilters(sp));
  const name = (sp.get('name') || 'Links_shipments').replace(/[^\w-]/g, '_');
  await sleep(300, 600);
  if (sp.get('format') === 'xlsx') {
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook(); wb.creator = 'Links demo';
    const ws = wb.addWorksheet('Shipments', { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = COLS.map(([h]) => ({ header: h, key: h, width: Math.max(10, h.length + 4) }));
    list.forEach(s => ws.addRow(COLS.map(([, f]) => f(s))));
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2D3688' } };
    ws.autoFilter = { from: 'A1', to: { row: 1, column: COLS.length } };
    const buf = await wb.xlsx.writeBuffer();
    return new Response(buf as ArrayBuffer, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}.xlsx"`, 'X-Row-Count': String(list.length) } });
  }
  const esc = (v: string | number) => { const s = String(v); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = [COLS.map(c => c[0]).join(','), ...list.map(s => COLS.map(([, f]) => esc(f(s))).join(','))].join('\r\n');
  return new Response('﻿' + csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.csv"`, 'X-Row-Count': String(list.length) } });
}

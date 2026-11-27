import { NextRequest } from 'next/server';
import { current, scoped, gridRows, parseGrid, periodLabel } from '@/lib/query';
import { scopedGF } from '@/lib/scope';
import { shipments, sleep, NOW } from '@/lib/data';
import { buildXlsx, buildCsv } from '@/lib/workbook';
import { PRESETS, COL_BY_ID } from '@/lib/columns';
import { CLIENT_BY_NAME } from '@/lib/clients';

const SECTIONS = ['Shipments', 'Containers', 'Milestones', 'Financials', 'CO2', 'Liner performance'];
/** GET /api/export?format=xlsx|csv&scope=view|filtered|report|job&cols=a,b&sections=..&summary=1&name=..&<global filters>&<grid params> */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams, { gf, ses } = scopedGF(req);
  const scope = sp.get('scope') ?? 'filtered', fmtx = sp.get('format') === 'csv' ? 'csv' : 'xlsx';
  let list = scope === 'view' ? gridRows(gf, parseGrid(sp)) : scope === 'report' ? scoped(gf) : current(gf);
  if (scope === 'job') { const s = shipments().find(x => x.job === sp.get('job') && (!ses.client || x.client === ses.client)); list = s ? [s] : []; }
  const cols = (sp.get('cols')?.split(',').filter(c => COL_BY_ID[c]) ?? []);
  const columns = cols.length ? cols : PRESETS.Operations;
  const sections = sp.get('sections')?.split(',').filter(s => SECTIONS.includes(s)) ?? ['Shipments'];
  const c = gf.client ? CLIENT_BY_NAME[gf.client] : null;
  const scopeLabel = c ? `${c.name} (${c.group})` : gf.group ? `Client group: ${gf.group}` : 'All clients';
  const filtersLabel = [`Period (ETD): ${scope === 'report' ? 'all dates' : periodLabel(gf)}`, `Mode: ${gf.mode || 'All modes'}`, `Office: ${gf.office || 'All offices'}`, ...(sp.get('q') ? [`Search: ${sp.get('q')}`] : []), `Export scope: ${scope}`];
  const date = NOW.toISOString().slice(0, 10);
  const name = (sp.get('name') || ['Links', sp.get('title') || 'Shipments', date, c?.code ?? gf.office ?? '', sp.get('q') ?? '', scope === 'job' ? sp.get('job') ?? '' : ''].filter(Boolean).join('_')).replace(/[^\w.-]+/g, '_');
  await sleep(200, 500);
  if (fmtx === 'csv') {
    const body = buildCsv(list, columns);
    return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.csv"`, 'X-Row-Count': String(list.length), 'X-File-Name': `${name}.csv` } });
  }
  const buf = await buildXlsx({ gf, ses, list, columns, sections, summary: sp.get('summary') !== '0', title: (sp.get('title') || 'Shipments report').replace(/_/g, ' '), scopeLabel, filtersLabel });
  return new Response(new Uint8Array(buf), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}.xlsx"`, 'X-Row-Count': String(list.length), 'X-File-Name': `${name}.xlsx` } });
}

import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { progressOf, ctrs } from '@/lib/bajaj/query';
import { pointAt } from '@/lib/geo';
import { laneLine } from '@/lib/bajaj/lanes';

const PAGE = 20;
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, q = (sp.get('q') ?? '').toLowerCase().replace(/\s/g, ''), line = sp.get('line') ?? '', page = Math.max(1, Number(sp.get('page')) || 1);
  const moving = g.ds.workOrders.filter(w => w.status === 'In transit' && w.pod && g.ds.lanes[w.pod]);
  let l = moving.filter(w => (!line || w.line === line) && (!q || [w.wo, w.vessel, w.booking, w.country, w.model, ...w.containerList.map(c => c.no)].join('|').toLowerCase().replace(/\s/g, '').includes(q)));
  l = [...l].sort((a, b) => (a.eta ?? '').localeCompare(b.eta ?? ''));
  const body: Record<string, unknown> = { total: l.length, page, pages: Math.max(1, Math.ceil(l.length / PAGE)),
    rows: l.slice((page - 1) * PAGE, page * PAGE).map(w => ({ job: w.wo, client: w.model ?? w.veh ?? '—', lane: `INNSA > ${w.pod}`, mode: 'Sea', carrier: w.line ?? '—', vessel: `${w.vessel ?? ''} ${w.voyage ?? ''}`.trim(), eta: w.eta, etaSrc: w.prov.eta?.source, ref: w.booking ?? '', progress: progressOf(w), originName: 'Nhava Sheva', destName: g.ds.lanes[w.pod!].name, containers: ctrs(w) })) };
  if (sp.get('fleet') === '1') {
    body.fleet = moving.map(w => { const r = laneLine(g.ds.lanes[w.pod!].wp, w.pod!), p = progressOf(w), [lng, lat] = pointAt(r, p), span = Math.max(0.0001, Math.min(0.985, p + 0.05) - p), [nx, ny] = pointAt(r, p + span), dur = Math.max(86400000, Date.parse(w.eta!) - Date.parse(w.atd!));
      return { job: w.wo, mode: 'Sea', lng: +lng.toFixed(3), lat: +lat.toFixed(3), nx: +nx.toFixed(3), ny: +ny.toFixed(3), span, p: +p.toFixed(4), rate: 1 / dur, late: false }; });
    body.lines = [...new Set(moving.map(w => w.line).filter(Boolean))].sort();
    body.arrived = g.ds.workOrders.filter(w => w.status === 'Arrived').length;
  }
  return NextResponse.json(body);
}

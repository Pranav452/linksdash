import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { progressOf, ctrs, filterWOs, parseFilters, countBy } from '@/lib/bajaj/query';
import { pointAt } from '@/lib/geo';
import { laneLine } from '@/lib/bajaj/lanes';

const PAGE = 20;
/** GET /api/bajaj/live?<global filters>&q&vline&page[&fleet=1] — work orders on the water, honouring the global filters */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, ds = g.ds, vline = sp.get('vline') ?? '', page = Math.max(1, Number(sp.get('page')) || 1);
  const f = parseFilters(sp), q = f.q; delete f.q; delete f.flag;
  const scoped = filterWOs(ds, f);
  const moving = scoped.filter(w => w.status === 'In transit' && w.pod && ds.lanes[w.pod]);
  const hit = q ? new Set(filterWOs(ds, { q })) : null;
  const l = (hit ? moving.filter(w => hit.has(w)) : moving).filter(w => !vline || w.line === vline).sort((a, b) => (a.eta ?? '').localeCompare(b.eta ?? ''));
  const today = Date.parse(ds.today);
  const body: Record<string, unknown> = { total: l.length, page, pages: Math.max(1, Math.ceil(l.length / PAGE)),
    rows: l.slice((page - 1) * PAGE, page * PAGE).map(w => ({ job: w.wo, model: w.model ?? w.veh, family: w.family, category: w.category, qty: w.qty, containers: ctrs(w), ctype: w.ctype, country: w.country, pod: w.pod, destName: ds.lanes[w.pod!].name,
      carrier: w.line, vessel: [w.vessel, w.voyage].filter(Boolean).join(' · '), eta: w.eta, etaSrc: w.prov.eta?.source ?? null, etaMethod: w.prov.eta?.method ?? '', progress: progressOf(w), daysLeft: w.eta ? Math.max(0, Math.round((Date.parse(w.eta) - today) / 86400000)) : null })) };
  if (sp.get('fleet') === '1') {
    const fleetSet = moving.filter(w => (!vline || w.line === vline) && w.atd && w.eta);
    body.fleet = fleetSet.map(w => { const r = laneLine(ds.lanes[w.pod!].wp, w.pod!), p = progressOf(w), [lng, lat] = pointAt(r, p), span = Math.max(0.0001, Math.min(0.985, p + 0.05) - p), [nx, ny] = pointAt(r, p + span), dur = Math.max(86400000, Date.parse(w.eta!) - Date.parse(w.atd!));
      return { job: w.wo, mode: 'Sea', lng: +lng.toFixed(3), lat: +lat.toFixed(3), nx: +nx.toFixed(3), ny: +ny.toFixed(3), span, p: +p.toFixed(4), rate: 1 / dur, late: false }; });
    body.byLine = Object.entries(countBy(moving, w => w.line ?? 'Not provided')).sort((a, b) => b[1] - a[1]).map(([line, n]) => ({ line, n }));
    body.byStatus = countBy(scoped, w => w.status);
    body.moving = moving.length;
  }
  return NextResponse.json(body);
}

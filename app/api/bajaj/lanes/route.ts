import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { filterWOs, parseFilters, laneStats, pageOf } from '@/lib/bajaj/query';

type L = ReturnType<typeof laneStats>[number];
const SORT: Record<string, (l: L) => number | string> = { containers: l => l.containers, wos: l => l.wos, transit: l => l.transit, km: l => l.km, name: l => l.name, country: l => l.country, inTransit: l => l.inTransit };
/** GET /api/bajaj/lanes?<global filters>&lq&sort&dir&page — lane stats computed in one pass over the filtered work orders */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, f = parseFilters(sp); delete f.q; delete f.flag;
  const all = laneStats(g.ds, filterWOs(g.ds, f));
  const q = (sp.get('lq') ?? '').toLowerCase().trim();
  const k = SORT[sp.get('sort') ?? 'containers'] ?? SORT.containers, dir = sp.get('dir') === 'asc' ? 1 : -1;
  const l = all.filter(x => !q || [x.code, x.name, x.country, x.hub, ...x.lines.map(y => y.line)].join('|').toLowerCase().includes(q))
    .sort((a, b) => { const x = k(a), y = k(b); return (x < y ? -1 : x > y ? 1 : 0) * dir || a.name.localeCompare(b.name); });
  const pg = pageOf(l, Number(sp.get('page')) || 1);
  const ds = g.ds;
  return NextResponse.json({ ...pg, rows: pg.rows.map(x => ({ ...x, wp: ds.lanes[x.code].wp })), co2: ds.co2, lanes: all.length,
    totals: { containers: all.reduce((s, x) => s + x.containers, 0), wos: all.reduce((s, x) => s + x.wos, 0), countries: new Set(all.map(x => x.country)).size, viaHub: all.filter(x => x.hub).length } });
}

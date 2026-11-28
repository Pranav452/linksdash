import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { filterWOs, gridRow, parseFilters, sortRows, pageOf, countBy, FLAGS } from '@/lib/bajaj/query';

/** GET /api/bajaj/grid?<global filters>&q&flag&sort&dir&page[&counts=1] — server-paged work-order grid */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, f = parseFilters(sp), ds = g.ds;
  const list = filterWOs(ds, f);
  const body: Record<string, unknown> = pageOf(sortRows(list.map(w => gridRow(ds, w)), sp.get('sort'), sp.get('dir')), Number(sp.get('page')) || 1);
  if (sp.get('counts') === '1') {
    // chip counts: status counts ignore the status filter, flag counts ignore the flag filter
    const noStatus = f.status ? filterWOs(ds, { ...f, status: '' }) : list;
    const noFlag = f.flag ? filterWOs(ds, { ...f, flag: '' }) : list;
    body.counts = { status: countBy(noStatus, w => w.status), statusAll: noStatus.length, flags: Object.fromEntries(Object.entries(FLAGS).map(([k, x]) => [k, noFlag.filter(w => x.test(ds, w)).length])), flagAll: noFlag.length };
  }
  return NextResponse.json(body);
}

import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { gridRow, filterWOs, parseFilters, pageOf, FLAGS, etdSlip, cutoffDays, maxBuffer } from '@/lib/bajaj/query';
import type { Dataset, WO } from '@/lib/bajaj/store';

const n = (s: string | null | undefined) => (s ?? '').toUpperCase().replace(/[\s-]/g, '');
const EX: Record<string, { flag: string; note: (ds: Dataset, w: WO) => string; key: (ds: Dataset, w: WO) => number }> = {
  late: { flag: 'late', note: (_, w) => `Gated in ${cutoffDays(w)} d after cut-off`, key: (_, w) => cutoffDays(w) ?? 0 },
  slip: { flag: 'bigslip', note: (_, w) => `ETD moved +${etdSlip(w)} d`, key: (_, w) => etdSlip(w) ?? 0 },
  buffer: { flag: 'longbuffer', note: (ds, w) => `Buffer stay ${maxBuffer(ds, w)} d`, key: (ds, w) => maxBuffer(ds, w) ?? 0 },
};
/**
 * GET /api/bajaj/track?q=REF&page          — reference search (exact matches first), paged
 * GET /api/bajaj/track?ex=late|slip|buffer — exception list for the global filters, paged
 * GET /api/bajaj/track?examples=1          — sample references + exception counts
 */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, ds = g.ds, page = Number(sp.get('page')) || 1;
  const f = parseFilters(sp); delete f.q; delete f.flag;
  if (sp.get('examples') === '1') {
    const l = filterWOs(ds, f), moving = l.filter(w => w.status === 'In transit' && w.containerList.length && w.booking) ;
    const pick = moving[0] ?? l.find(w => w.containerList.length && w.booking && w.bl);
    const withBl = l.find(w => w.bl && w !== pick);
    return NextResponse.json({
      examples: pick ? [{ kind: 'Container', ref: pick.containerList[0].no }, { kind: 'Booking', ref: pick.booking }, ...(withBl ? [{ kind: 'BL', ref: withBl.bl }] : []), { kind: 'Work order', ref: (l[1] ?? pick).wo }].filter(x => x.ref) : [],
      counts: Object.fromEntries(Object.entries(EX).map(([k, e]) => [k, l.filter(w => FLAGS[e.flag].test(ds, w)).length])),
    });
  }
  const ex = sp.get('ex');
  if (ex && EX[ex]) {
    const e = EX[ex];
    const l = filterWOs(ds, { ...f, flag: e.flag }).sort((a, b) => e.key(ds, b) - e.key(ds, a));
    const pg = pageOf(l, page);
    return NextResponse.json({ ...pg, rows: pg.rows.map(w => ({ ...gridRow(ds, w), note: e.note(ds, w) })) });
  }
  const q = n(sp.get('q'));
  if (q.length < 4) return NextResponse.json({ error: 'Enter at least 4 characters of a container, booking, BL or work order number' }, { status: 400 });
  const exact = ds.workOrders.filter(w => n(w.wo) === q || n(w.booking) === q || n(w.bl) === q || w.containerList.some(c => c.no === q));
  const ex2 = new Set(exact);
  const partial = ds.workOrders.filter(w => !ex2.has(w) && (n(w.wo).includes(q) || n(w.booking).includes(q) || n(w.bl).includes(q) || w.containerList.some(c => c.no.includes(q))));
  const all = [...exact, ...partial];
  const pg = pageOf(all, page);
  const why = (w: WO) => { const ex = ex2.has(w), c = w.containerList.find(x => x.no.includes(q));
    if (n(w.wo).includes(q)) return ex ? 'Work order number' : `Work order number contains ${q}`;
    if (c) return `${ex ? '' : 'Partial · '}Container ${c.no}`;
    if (n(w.booking).includes(q)) return `${ex ? '' : 'Partial · '}Booking ${w.booking}`;
    return `${ex ? '' : 'Partial · '}BL ${w.bl}`; };
  return NextResponse.json({ ...pg, exact: exact.length, rows: pg.rows.map(w => ({ ...gridRow(ds, w), note: why(w) })) });
}

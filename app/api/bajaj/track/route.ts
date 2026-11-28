import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { gridRow } from '@/lib/bajaj/query';

const n = (s: string | null | undefined) => (s ?? '').toUpperCase().replace(/[\s-]/g, '');
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const q = n(req.nextUrl.searchParams.get('q'));
  if (q.length < 4) return NextResponse.json({ error: 'Enter a container, booking, BL or work order number' }, { status: 400 });
  const hits = g.ds.workOrders.filter(w => n(w.wo) === q || n(w.booking) === q || n(w.bl) === q || w.containerList.some(c => c.no === q));
  const list = hits.length ? hits : g.ds.workOrders.filter(w => n(w.wo).startsWith(q) || w.containerList.some(c => c.no.startsWith(q)) || n(w.booking).startsWith(q)).slice(0, 10);
  if (!list.length) return NextResponse.json({ error: 'No work order found for that reference' }, { status: 404 });
  return NextResponse.json({ results: list.slice(0, 10).map(w => ({ ...gridRow(g.ds, w), container: w.containerList.find(c => c.no === q)?.no ?? null, booking: w.booking, bl: w.bl })) });
}

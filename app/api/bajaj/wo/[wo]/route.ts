import { NextRequest, NextResponse } from 'next/server';
import { guard, woByNo } from '@/lib/bajaj/store';
import { loadPlan, progressOf, cutoff, ctrs } from '@/lib/bajaj/query';

export async function GET(req: NextRequest, ctx: { params: Promise<{ wo: string }> }) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const no = decodeURIComponent((await ctx.params).wo).toUpperCase();
  const w = woByNo(no);
  if (!w) return NextResponse.json({ error: 'Work order not found' }, { status: 404 });
  const ds = g.ds, lane = w.pod ? ds.lanes[w.pod] : null;
  const c = Math.max(0, Math.min(w.containerList.length - 1, Number(req.nextUrl.searchParams.get('c')) || 0));
  return NextResponse.json({ ...w, nContainers: ctrs(w), lane, family: w.family ? ds.families[w.family] : null, familyKey: w.family, cutoffStatus: cutoff(w), progress: progressOf(w), plan: loadPlan(ds, w, c), planIndex: c,
    buffer: w.bufferIds.map(i => ds.buffer[i]), charges: ds.charges.filter(x => x.wo === w.wo), co2: ds.co2, today: ds.today });
}

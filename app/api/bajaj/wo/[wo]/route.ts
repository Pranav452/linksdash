import { NextRequest, NextResponse } from 'next/server';
import { guard, woByNo } from '@/lib/bajaj/store';
import { woFile } from '@/lib/bajaj/woFile';

/** GET /api/bajaj/wo/:wo — the whole work-order file (timeline, legs, lane/business-line benchmarks, docs, provenance) in one call */
export async function GET(req: NextRequest, ctx: { params: Promise<{ wo: string }> }) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const no = decodeURIComponent((await ctx.params).wo).toUpperCase();
  const w = woByNo(no);
  if (!w) return NextResponse.json({ error: `Work order ${no} was not found in the Bajaj Auto workbook` }, { status: 404 });
  return NextResponse.json(woFile(g.ds, w), { headers: { 'Cache-Control': 'private, max-age=60' } });
}

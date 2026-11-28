import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { modelDetail } from '@/lib/bajaj/models';

export async function GET(req: NextRequest, ctx: { params: Promise<{ key: string }> }) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const d = modelDetail(g.ds, (await ctx.params).key, Math.max(1, Number(req.nextUrl.searchParams.get('page')) || 1));
  return d ? NextResponse.json(d) : NextResponse.json({ error: 'Model not found' }, { status: 404 });
}

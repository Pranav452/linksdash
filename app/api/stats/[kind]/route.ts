import { NextRequest, NextResponse } from 'next/server';
import { analytics } from '@/lib/analytics';
import { scopedGF } from '@/lib/scope';
import { sleep } from '@/lib/data';

export async function GET(req: NextRequest, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params;
  const { gf } = scopedGF(req);
  const data = analytics(kind, gf);
  await sleep();
  if (!data) return NextResponse.json({ error: 'Unknown report' }, { status: 404 });
  return NextResponse.json(data);
}

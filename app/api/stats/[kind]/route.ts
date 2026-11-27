import { NextRequest, NextResponse } from 'next/server';
import { stats, parseRange } from '@/lib/query';
import { sleep } from '@/lib/data';

export async function GET(req: NextRequest, ctx: { params: Promise<{ kind: string }> }) {
  const { kind } = await ctx.params;
  const data = stats(kind, parseRange(req.nextUrl.searchParams.get('range')));
  await sleep();
  if (!data) return NextResponse.json({ error: 'Unknown report' }, { status: 404 });
  return NextResponse.json(data);
}

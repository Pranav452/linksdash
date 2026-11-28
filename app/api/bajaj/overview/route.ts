import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { filterWOs, overview, parseFilters } from '@/lib/bajaj/query';

export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  return NextResponse.json(overview(g.ds, filterWOs(g.ds, parseFilters(req.nextUrl.searchParams))));
}

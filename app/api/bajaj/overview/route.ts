import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { filterWOs, parseFilters } from '@/lib/bajaj/query';
import { overviewV2 } from '@/lib/bajaj/overview';

export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  return NextResponse.json(overviewV2(g.ds, filterWOs(g.ds, parseFilters(req.nextUrl.searchParams))));
}

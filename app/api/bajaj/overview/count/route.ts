import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { filterWOs, parseFilters } from '@/lib/bajaj/query';

/** Work-order count for the current global filters (feeds the scope line on every Bajaj page). */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  return NextResponse.json({ total: filterWOs(g.ds, parseFilters(req.nextUrl.searchParams)).length });
}

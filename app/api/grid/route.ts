import { NextRequest, NextResponse } from 'next/server';
import { gridRows, gridRow, parseGrid, scoped, current } from '@/lib/query';
import { scopedGF } from '@/lib/scope';
import { sleep } from '@/lib/data';

const PAGE = 20;
export async function GET(req: NextRequest) {
  const { gf } = scopedGF(req), g = parseGrid(req.nextUrl.searchParams);
  // scope=all ignores the date window (used by tracking/live helpers)
  const list = gridRows(gf, g, req.nextUrl.searchParams.get('window') === 'all' ? scoped(gf) : current(gf));
  await sleep();
  return NextResponse.json({ total: list.length, page: g.page, pages: Math.max(1, Math.ceil(list.length / PAGE)), rows: list.slice((g.page - 1) * PAGE, g.page * PAGE).map(gridRow) });
}

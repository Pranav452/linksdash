import { NextRequest, NextResponse } from 'next/server';
import { filter, parseFilters, row } from '@/lib/query';
import { sleep } from '@/lib/data';

const PAGE_SIZE = 20;
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const list = filter(parseFilters(sp));
  await sleep();
  return NextResponse.json({ total: list.length, page, pageSize: PAGE_SIZE, pages: Math.max(1, Math.ceil(list.length / PAGE_SIZE)), rows: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(row) });
}

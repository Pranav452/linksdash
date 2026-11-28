import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { filterWOs, gridRow, parseFilters } from '@/lib/bajaj/query';

const PAGE = 20;
const SORTS: Record<string, (r: ReturnType<typeof gridRow>) => string | number> = { etd: r => r.etd ?? '', stuffing: r => r.stuffing ?? '', eta: r => r.eta ?? '', wo: r => r.wo, qty: r => r.qty ?? 0, cont: r => r.cont ?? 0, country: r => r.country ?? '' };
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, page = Math.max(1, Number(sp.get('page')) || 1), sk = SORTS[sp.get('sort') ?? 'etd'] ?? SORTS.etd, dir = sp.get('dir') === 'asc' ? 1 : -1;
  const rows = filterWOs(g.ds, parseFilters(sp)).map(w => gridRow(g.ds, w)).sort((a, b) => { const x = sk(a), y = sk(b); return (x < y ? -1 : x > y ? 1 : 0) * dir; });
  return NextResponse.json({ total: rows.length, page, pages: Math.max(1, Math.ceil(rows.length / PAGE)), rows: rows.slice((page - 1) * PAGE, page * PAGE) });
}

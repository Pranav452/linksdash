import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { filterWOs, parseFilters } from '@/lib/bajaj/query';
import { breakdown, DIMS } from '@/lib/bajaj/overview';

const PAGE = 20;
/** Paged breakdown of one overview dimension: ?dim=country&page=1&q=sri + the global Bajaj filters. */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, dim = sp.get('dim') ?? '';
  const d = DIMS[dim]; if (!d) return NextResponse.json({ error: 'Unknown dimension' }, { status: 400 });
  const all = breakdown(g.ds, filterWOs(g.ds, parseFilters(sp)), dim);
  const q = (sp.get('q') ?? '').trim().toLowerCase();
  const rows = q ? all.filter(r => `${r.label} ${r.key} ${r.sub ?? ''}`.toLowerCase().includes(q)) : all;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE)), page = Math.min(pages, Math.max(1, Number(sp.get('page')) || 1));
  const total = all.reduce((s, r) => s + r.v, 0);
  return NextResponse.json({ dim, title: d.title, measure: d.measure, kind: d.kind, total, max: all[0]?.v ?? 0, count: rows.length, page, pages, rows: rows.slice((page - 1) * PAGE, page * PAGE).map((r, i) => ({ ...r, rank: (page - 1) * PAGE + i + 1 })) });
}

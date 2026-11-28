import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { modelsSummary } from '@/lib/bajaj/models';
import { filterWOs, parseFilters, pageOf } from '@/lib/bajaj/query';

const SORT: Record<string, (m: ReturnType<typeof modelsSummary>['models'][number]) => number | string> = { containers: m => m.containers, units: m => m.pieces ?? m.units, wos: m => m.wos, teu: m => m.teu, label: m => m.label };
/** GET /api/bajaj/models?<global filters>&mq&sort&dir&page&per — filter-aware, server-paged model list */
export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const sp = req.nextUrl.searchParams, f = parseFilters(sp); delete f.q; delete f.flag; delete f.model;
  const { models, months } = modelsSummary(g.ds, filterWOs(g.ds, f));
  const q = (sp.get('mq') ?? '').toLowerCase().trim();
  const k = SORT[sp.get('sort') ?? 'containers'] ?? SORT.containers, dir = sp.get('dir') === 'asc' ? 1 : -1;
  const l = models.filter(m => !q || [m.label, m.key, m.category, ...m.variants].join('|').toLowerCase().includes(q))
    .sort((a, b) => { const x = k(a), y = k(b); return (x < y ? -1 : x > y ? 1 : 0) * dir || a.label.localeCompare(b.label); });
  const per = Math.min(24, Math.max(6, Number(sp.get('per')) || 12));
  return NextResponse.json({ ...pageOf(l, Number(sp.get('page')) || 1, per), months, all: models.length });
}

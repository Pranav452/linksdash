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
  // model mix for the filtered scope: containers / units / work orders by vehicle category
  const cats = new Map<string, { cat: string; models: number; units: number; containers: number; wos: number }>();
  for (const m of models) {
    const cat = m.category ?? 'other', c = cats.get(cat) ?? { cat, models: 0, units: 0, containers: 0, wos: 0 };
    c.models++; c.units += m.kind === 'parts' ? 0 : m.units; c.containers += m.containers; c.wos += m.wos; cats.set(cat, c);
  }
  const mix = [...cats.values()].sort((a, b) => b.containers - a.containers);
  const top = [...models].sort((a, b) => b.containers - a.containers)[0];
  const totals = mix.reduce((t, c) => ({ units: t.units + c.units, containers: t.containers + c.containers, wos: t.wos + c.wos }), { units: 0, containers: 0, wos: 0 });
  return NextResponse.json({ ...pageOf(l, Number(sp.get('page')) || 1, per), months, all: models.length, mix, totals, top: top ? { key: top.key, label: top.label, containers: top.containers } : null });
}

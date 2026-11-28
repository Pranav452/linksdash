import { NextRequest, NextResponse } from 'next/server';
import { dataset } from '@/lib/bajaj/store';
import { verify, tenantOf, SESSION_COOKIE } from '@/lib/auth';

/** Workspace meta: session, filter options and a slim import-quality summary.
 *  The heavy per-value correction examples are only returned with ?full=1. */
export async function GET(req: NextRequest) {
  const user = await verify(req.cookies.get(SESSION_COOKIE)?.value);
  if (tenantOf(user) !== 'bajaj') return NextResponse.json({ error: 'Not available in this workspace' }, { status: 403 });
  const ds = await dataset();
  const session = { user: user!, workspace: 'Bajaj Auto Ltd' };
  if (!ds) return NextResponse.json({ hasData: false, session });
  const full = req.nextUrl.searchParams.get('full') === '1';
  const l = ds.workOrders, uniq = (f: (w: (typeof l)[number]) => string | null) => [...new Set(l.map(f).filter(Boolean) as string[])].sort();
  const { examples, ...slim } = ds.quality as Record<string, unknown>;
  return NextResponse.json({
    hasData: true, session, generatedAt: ds.generatedAt, today: ds.today, total: l.length,
    options: { tab: uniq(w => w.tab), country: uniq(w => w.country), pod: uniq(w => w.pod).map(c => ({ code: c, name: ds.lanes[c]?.name ?? c })).sort((a, b) => a.name.localeCompare(b.name)), line: uniq(w => w.line), plant: uniq(w => w.plant), cargo: uniq(w => w.cargo),
      status: ['Planned', 'Pre-carriage', 'Gated in', 'In transit', 'Arrived'], model: uniq(w => w.family).map(k => ({ key: k, label: ds.families[k]?.label ?? k })).sort((a, b) => a.label.localeCompare(b.label)), gate: uniq(w => w.polGate) },
    quality: full ? { ...slim, examples } : slim,
  });
}

import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { modelDetail } from '@/lib/bajaj/models';
import { loadPlan, ctrs } from '@/lib/bajaj/query';

export async function GET(req: NextRequest, ctx: { params: Promise<{ key: string }> }) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const key = (await ctx.params).key;
  const d = modelDetail(g.ds, key, Math.max(1, Number(req.nextUrl.searchParams.get('page')) || 1));
  if (!d) return NextResponse.json({ error: 'Model not found' }, { status: 404 });
  // typical container for this model: the most common units-per-container among its full-container work orders
  const all = g.ds.workOrders.filter(w => w.family === key && w.ctype !== 'LCL' && ctrs(w) > 0 && (w.qty ?? 0) > 0 && w.containerList?.length);
  // built-up crates show the vehicles themselves — prefer them when this model ships any CBU
  const ws = all.some(w => w.packState === 'CBU') ? all.filter(w => w.packState === 'CBU') : all;
  const per = (w: (typeof ws)[number]) => Math.ceil((w.qty ?? 0) / ctrs(w));
  const freq = new Map<number, number>(); ws.forEach(w => freq.set(per(w), (freq.get(per(w)) ?? 0) + 1));
  const mode = [...freq.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0];
  const rep = ws.filter(w => per(w) === mode).sort((a, b) => (b.etd ?? '').localeCompare(a.etd ?? ''))[0]
    ?? g.ds.workOrders.filter(w => w.family === key && w.ctype !== 'LCL' && ctrs(w) > 0 && w.containerList?.length).sort((a, b) => (b.etd ?? '').localeCompare(a.etd ?? ''))[0];
  const plan = rep ? loadPlan(g.ds, rep, 0) : null;
  return NextResponse.json({ ...d, plan, planWo: plan ? rep!.wo : null });
}

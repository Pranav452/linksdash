import { NextRequest, NextResponse } from 'next/server';
import { guard } from '@/lib/bajaj/store';
import { ctrs } from '@/lib/bajaj/query';

export async function GET(req: NextRequest) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const l = g.ds.workOrders;
  const lanes = Object.values(g.ds.lanes).map(ln => { const ws = l.filter(w => w.pod === ln.code); const lines = new Map<string, number>(); ws.forEach(w => w.line && lines.set(w.line, (lines.get(w.line) ?? 0) + ctrs(w)));
    return { code: ln.code, name: ln.name, country: ln.country, transit: ln.transit, hub: ln.hubName, km: ln.km, note: ln.note, wos: ws.length, containers: ws.reduce((s, w) => s + ctrs(w), 0), lines: [...lines.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => ({ line: k, containers: v })) };
  }).filter(x => x.wos).sort((a, b) => b.containers - a.containers);
  return NextResponse.json({ lanes, co2: g.ds.co2 });
}

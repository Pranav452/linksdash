import { NextRequest, NextResponse } from 'next/server';
import { CLIENTS } from '@/lib/clients';
import { current, onTimePct, scoped } from '@/lib/query';
import { scopedGF } from '@/lib/scope';
import { sleep } from '@/lib/data';

export async function GET(req: NextRequest) {
  const { gf, ses } = scopedGF(req);
  const cl = CLIENTS.filter(c => !ses.client || c.name === ses.client).filter(c => !gf.group || c.group === gf.group);
  const cur = current({ ...gf, client: '' }), all = scoped({ ...gf, client: '' });
  const rows = cl.map(c => {
    const l = cur.filter(s => s.client === c.name), a = all.filter(s => s.client === c.name);
    return { code: c.code, name: c.name, group: c.group, country: c.country, city: c.city, manager: c.manager, industry: c.industry,
      shipments: l.length, active: a.filter(s => s.status !== 'Delivered').length, teu: l.reduce((x, s) => x + s.teu, 0), revenue: l.reduce((x, s) => x + s.revenue, 0),
      margin: l.length ? (100 * l.reduce((x, s) => x + s.revenue - s.cost, 0)) / Math.max(1, l.reduce((x, s) => x + s.revenue, 0)) : null, onTime: onTimePct(l), co2: l.reduce((x, s) => x + s.co2eKg, 0) / 1000,
      lastActivity: a.map(s => s.atd ?? s.booked).sort().pop() ?? null };
  }).sort((a, b) => b.revenue - a.revenue);
  await sleep();
  return NextResponse.json({ rows });
}

import { NextResponse } from 'next/server';
import { shipments, sleep, routePoints, carrierUrl, PORTS } from '@/lib/data';

export async function GET(_: Request, ctx: { params: Promise<{ job: string }> }) {
  const { job } = await ctx.params;
  const s = shipments().find(x => x.job === job);
  await sleep();
  if (!s) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ...s, route: routePoints(s), carrierUrl: carrierUrl(s), originName: PORTS[s.origin].name, destName: PORTS[s.dest].name, hubName: s.hub ? PORTS[s.hub].name : null });
}

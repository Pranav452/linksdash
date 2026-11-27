import { NextRequest, NextResponse } from 'next/server';
import { shipments as all, sleep, routePoints, carrierUrl, PORTS } from '@/lib/data';
import { session, canSee } from '@/lib/scope';

const n = (s: string) => s.toUpperCase().replace(/[\s-]/g, '');
export async function GET(req: NextRequest) {
  const q = n(req.nextUrl.searchParams.get('q') ?? ''), ses = session(req);
  const shipments = () => all().filter(s => canSee(ses, s));
  await sleep(250, 450);
  if (q.length < 4) return NextResponse.json({ error: 'Enter a container, booking or job number' }, { status: 400 });
  const s = shipments().find(x => n(x.job) === q || n(x.ref) === q || x.containers.some(c => n(c.no) === q))
    ?? shipments().find(x => x.containers.some(c => n(c.no).startsWith(q)) || n(x.job).startsWith(q));
  if (!s) return NextResponse.json({ error: 'No shipment found for that reference' }, { status: 404 });
  const ctr = s.containers.find(c => n(c.no) === q) ?? s.containers[0] ?? null;
  return NextResponse.json({ ...s, container: ctr, route: routePoints(s), carrierUrl: carrierUrl(s), originName: PORTS[s.origin].name, destName: PORTS[s.dest].name, hubName: s.hub ? PORTS[s.hub].name : null });
}

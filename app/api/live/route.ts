import { NextRequest, NextResponse } from 'next/server';
import { live, liveRow, fleet } from '@/lib/live';
import { PORTS, sleep } from '@/lib/data';
import { session } from '@/lib/scope';

const PAGE = 20;
const norm = (s: string) => s.toLowerCase().replace(/[\s-]/g, '');
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const q = norm(sp.get('q') ?? ''), mode = sp.get('mode') ?? '', carrier = sp.get('carrier') ?? '', page = Math.max(1, Number(sp.get('page')) || 1);
  const ses = session(req);
  let l = live(ses.client);
  if (mode) l = l.filter(s => s.mode === mode);
  if (carrier) l = l.filter(s => s.carrier === carrier);
  if (q) l = l.filter(s => norm([s.job, s.client, s.carrier, s.vessel, s.ref, s.origin, s.dest, PORTS[s.origin].name, PORTS[s.dest].name, ...s.containers.map(c => c.no)].join('|')).includes(q));
  l = [...l].sort((a, b) => a.eta.localeCompare(b.eta));
  await sleep();
  const body: Record<string, unknown> = { total: l.length, page, pages: Math.max(1, Math.ceil(l.length / PAGE)), rows: l.slice((page - 1) * PAGE, page * PAGE).map(liveRow) };
  if (sp.get('fleet') === '1') { body.fleet = fleet(ses.client); body.carriers = [...new Set(live(ses.client).map(s => s.carrier))].sort(); }
  return NextResponse.json(body);
}

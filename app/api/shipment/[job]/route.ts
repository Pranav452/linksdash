import { NextRequest, NextResponse } from 'next/server';
import { shipments, sleep, routePoints, carrierUrl, PORTS, laneOf } from '@/lib/data';
import { chargesOf, invoiceOf, documentsOf, auditOf, notesOf, ataOf } from '@/lib/erp';
import { transitDays, delayDays } from '@/lib/query';
import { session, canSee } from '@/lib/scope';
import { CLIENT_BY_NAME } from '@/lib/clients';

export async function GET(req: NextRequest, ctx: { params: Promise<{ job: string }> }) {
  const { job } = await ctx.params;
  const s = shipments().find(x => x.job === job);
  await sleep();
  if (!s || !canSee(session(req), s)) return NextResponse.json({ error: 'Shipment not found' }, { status: 404 });
  const legs = [{ from: s.origin, to: s.hub ?? s.dest, mode: s.mode, carrier: s.carrier, vessel: `${s.vessel} ${s.voyage}`.trim(), etd: s.etd, atd: s.atd }];
  if (s.hub) { const ts = s.events.find(e => e.label.startsWith('Departed ' + s.hub)); legs.push({ from: s.hub, to: s.dest, mode: s.mode, carrier: s.carrier, vessel: `${s.vessel.split(' ')[0]} feeder`, etd: ts?.date ?? s.etd, atd: ts?.done ? ts.date : null }); }
  const c = CLIENT_BY_NAME[s.client];
  return NextResponse.json({
    ...s, ata: ataOf(s), lane: laneOf(s), originName: PORTS[s.origin].name, destName: PORTS[s.dest].name, hubName: s.hub ? PORTS[s.hub].name : null, hubAt: s.hub ? [PORTS[s.hub].lat, PORTS[s.hub].lon] : null,
    route: routePoints(s), carrierUrl: carrierUrl(s), legs, charges: chargesOf(s), invoice: invoiceOf(s), documents: documentsOf(s), audit: auditOf(s), notes: notesOf(s),
    transit: transitDays(s), delay: delayDays(s), clientInfo: c ? { code: c.code, group: c.group, country: c.country, city: c.city, manager: c.manager } : null,
    statusHistory: s.events.filter(e => e.done).map(e => ({ at: e.date, status: e.label })),
  });
}

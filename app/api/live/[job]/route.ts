import { NextRequest, NextResponse } from 'next/server';
import { session, canSee } from '@/lib/scope';
import { shipments, sleep, carrierUrl, PORTS, NOW } from '@/lib/data';
import { liveRoute, progressOf, ratePerMs } from '@/lib/live';

export async function GET(req: NextRequest, ctx: { params: Promise<{ job: string }> }) {
  const { job } = await ctx.params;
  const s = shipments().find(x => x.job === job);
  await sleep(120, 260);
  if (!s || !canSee(session(req), s)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const hub = s.hub ? { code: s.hub, lng: PORTS[s.hub].lon, lat: PORTS[s.hub].lat, name: PORTS[s.hub].name } : null;
  return NextResponse.json({
    job: s.job, client: s.client, consignee: s.consignee, mode: s.mode, load: s.load, carrier: s.carrier, vessel: s.vessel, voyage: s.voyage, ref: s.ref,
    origin: s.origin, dest: s.dest, originName: PORTS[s.origin].name, destName: PORTS[s.dest].name, hub, status: s.status,
    etd: s.etd, atd: s.atd, eta: s.eta, ata: s.ata, teu: s.teu, weightKg: s.weightKg, containers: s.containers.map(c => c.no), distanceKm: s.distanceKm, co2eKg: s.co2eKg,
    events: s.events, route: liveRoute(s), progress: progressOf(s), rate: ratePerMs(s), carrierUrl: carrierUrl(s), now: NOW.toISOString(),
  });
}

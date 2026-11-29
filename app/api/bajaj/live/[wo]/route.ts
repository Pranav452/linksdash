import { NextRequest, NextResponse } from 'next/server';
import { guard, woByNo, partyOf } from '@/lib/bajaj/store';
import { progressOf, DAY } from '@/lib/bajaj/query';
import { laneLine } from '@/lib/bajaj/lanes';

export async function GET(req: NextRequest, ctx: { params: Promise<{ wo: string }> }) {
  const g = await guard(req); if (g instanceof NextResponse) return g;
  const w = woByNo(decodeURIComponent((await ctx.params).wo).toUpperCase());
  if (!w || !w.pod || !g.ds.lanes[w.pod]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const ln = g.ds.lanes[w.pod];
  return NextResponse.json({ job: w.wo, client: w.model ?? w.veh, consignee: partyOf(w)?.name ?? 'Not provided', mode: 'Sea', load: w.ctype, carrier: w.line, vessel: w.vessel, voyage: w.voyage, ref: w.booking, origin: 'INNSA', dest: w.pod, originName: 'Nhava Sheva', destName: ln.name,
    hub: ln.hubAt ? { code: ln.hub, lat: ln.hubAt[0], lng: ln.hubAt[1], name: ln.hubName } : null, status: w.status, etd: w.etd, atd: w.atd, eta: w.eta, ata: w.ata, teu: w.teu, weightKg: w.estKg, containers: w.containerList.map(c => c.no), distanceKm: w.distanceKm, co2eKg: w.co2eKg,
    prov: w.prov, route: laneLine(ln.wp, w.pod), progress: progressOf(w), rate: w.atd && w.eta ? 1 / Math.max(DAY, Date.parse(w.eta) - Date.parse(w.atd)) : 0, now: g.ds.today });
}

import { NextRequest, NextResponse } from 'next/server';
import { shipments, NOW, laneOf } from '@/lib/data';
import { session, canSee } from '@/lib/scope';

const DAY = 86400000;
export async function GET(req: NextRequest) {
  const ses = session(req), now = NOW.getTime();
  const l = shipments().filter(s => canSee(ses, s));
  const out: { id: string; kind: 'eta' | 'delay' | 'arrival' | 'roll'; title: string; body: string; at: string; href: string }[] = [];
  l.filter(s => s.etaOriginal !== s.eta && s.status === 'In transit').slice(0, 4).forEach(s => out.push({ id: s.job + 'e', kind: 'eta', title: `ETA changed · ${s.job}`, body: `${s.client} · ${laneOf(s)} · now ${s.eta.slice(0, 10)}`, at: new Date(now - (2 + out.length * 3) * 3600000).toISOString(), href: `/shipments/${s.job}` }));
  l.filter(s => s.ata && now - Date.parse(s.ata) < 2 * DAY).slice(0, 3).forEach(s => out.push({ id: s.job + 'a', kind: 'arrival', title: `Arrived ${s.dest} · ${s.job}`, body: `${s.client} · ${s.carrier}`, at: s.ata!, href: `/shipments/${s.job}` }));
  l.filter(s => s.status === 'In transit' && Date.parse(s.eta) < now).slice(0, 3).forEach(s => out.push({ id: s.job + 'd', kind: 'delay', title: `Overdue · ${s.job}`, body: `${s.client} · ETA was ${s.eta.slice(0, 10)}`, at: new Date(now - 5 * 3600000).toISOString(), href: `/shipments/${s.job}` }));
  l.filter(s => s.rolled && s.status !== 'Delivered').slice(0, 2).forEach(s => out.push({ id: s.job + 'r', kind: 'roll', title: `Booking rolled · ${s.job}`, body: `${s.client} · new ETD ${s.etd.slice(0, 10)}`, at: s.etdOriginal, href: `/shipments/${s.job}` }));
  return NextResponse.json({ items: out.sort((a, b) => b.at.localeCompare(a.at)) });
}

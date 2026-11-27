import { NextRequest, NextResponse } from 'next/server';
import { shipments, PORTS, laneOf } from '@/lib/data';
import { CLIENTS } from '@/lib/clients';
import { session, canSee } from '@/lib/scope';

const n = (s: string) => s.toLowerCase().replace(/[\s-]/g, '');
export async function GET(req: NextRequest) {
  const q = n(req.nextUrl.searchParams.get('q') ?? ''), ses = session(req);
  if (q.length < 2) return NextResponse.json({ results: [] });
  const ships = shipments().filter(s => canSee(ses, s) && n([s.job, s.mbl, s.hbl, s.ref, ...s.containers.map(c => c.no), s.orderNo].join('|')).includes(q)).slice(0, 6)
    .map(s => ({ type: 'Shipment', label: s.job, sub: `${s.client} · ${laneOf(s)} · ${s.status}`, href: `/shipments/${s.job}` }));
  const clients = CLIENTS.filter(c => (!ses.client || c.name === ses.client) && n(c.name + c.code + c.group).includes(q)).slice(0, 4).map(c => ({ type: 'Client', label: c.name, sub: `${c.group} · ${c.country}`, href: `/clients/${c.code}` }));
  const ports = Object.entries(PORTS).filter(([k, p]) => n(k + p.name).includes(q)).slice(0, 4).map(([k, p]) => ({ type: 'Port', label: `${p.name} (${k})`, sub: 'Shipments touching this port', href: `/shipments?q=${k}` }));
  return NextResponse.json({ results: [...ships, ...clients, ...ports] });
}

import { NextRequest, NextResponse } from 'next/server';
import { shipments, NOW } from '@/lib/data';
import { CLIENTS, GROUPS } from '@/lib/clients';
import { OFFICE_NAMES } from '@/lib/erp';
import { session } from '@/lib/scope';

export async function GET(req: NextRequest) {
  const ses = session(req), l = shipments();
  const count: Record<string, number> = {}; l.forEach(s => { count[s.client] = (count[s.client] ?? 0) + 1; });
  const clients = CLIENTS.filter(c => !ses.client || c.name === ses.client).map(c => ({ code: c.code, name: c.name, group: c.group, n: count[c.name] ?? 0 }));
  return NextResponse.json({ session: ses, clients, groups: ses.client ? [] : GROUPS, offices: OFFICE_NAMES, carriers: [...new Set(l.map(s => s.carrier))].sort(), syncedAt: new Date(NOW.getTime() - 14 * 60000).toISOString(), total: l.length, allClients: ses.role === 'admin' ? CLIENTS.map(c => ({ code: c.code, name: c.name })) : [] });
}

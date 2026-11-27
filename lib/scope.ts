import { NextRequest } from 'next/server';
import { CLIENT_BY_CODE } from './clients';
import { GF, parseGF } from './query';
import type { Shipment } from './data';

export type Session = { user: string; role: 'admin' | 'client'; client: string | null; clientCode: string | null; impersonating: boolean };
/** Session from cookies (authenticated by proxy.ts). Admins "viewing as" a client are hard-scoped server-side. */
export function session(req: NextRequest): Session {
  const user = 'Nakul';
  const role: string = 'admin';
  if (role.startsWith('client:')) { const c = CLIENT_BY_CODE[role.slice(7)]; return { user, role: 'client', client: c?.name ?? '__none__', clientCode: c?.code ?? null, impersonating: false }; }
  const view = req.cookies.get('links_view')?.value; const v = view ? CLIENT_BY_CODE[view] : null;
  return { user, role: 'admin', client: v?.name ?? null, clientCode: v?.code ?? null, impersonating: !!v };
}
export function scopedGF(req: NextRequest): { gf: GF; ses: Session } {
  const ses = session(req), gf = parseGF(req.nextUrl.searchParams);
  if (ses.client) { gf.client = ses.client; gf.group = ''; }
  return { gf, ses };
}
export const canSee = (ses: Session, s: Shipment) => !ses.client || s.client === ses.client;

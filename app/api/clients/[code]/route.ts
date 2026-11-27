import { NextRequest, NextResponse } from 'next/server';
import { CLIENT_BY_CODE } from '@/lib/clients';
import { analytics } from '@/lib/analytics';
import { scopedGF } from '@/lib/scope';
import { sleep } from '@/lib/data';

export async function GET(req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params; const { gf, ses } = scopedGF(req);
  const c = CLIENT_BY_CODE[code];
  await sleep();
  if (!c || (ses.client && ses.client !== c.name)) return NextResponse.json({ error: 'Client not found' }, { status: 404 });
  const f = { ...gf, client: c.name, group: '' };
  return NextResponse.json({ client: c, overview: analytics('overview', f), liners: analytics('liners', f), co2: analytics('sustainability', f), fin: analytics('financials', f) });
}

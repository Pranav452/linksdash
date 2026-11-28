import { NextRequest, NextResponse } from 'next/server';
import { checkCredentials, sign, tenantOf, SESSION_COOKIE } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const { username = '', password = '' } = await req.json().catch(() => ({}));
  await new Promise(r => setTimeout(r, 350));
  const user = await checkCredentials(String(username), String(password));
  if (!user) return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 });
  const res = NextResponse.json({ ok: true, home: tenantOf(user) === 'bajaj' ? '/bajaj/overview' : '/overview' });
  res.cookies.set(SESSION_COOKIE, await sign(user), { httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.NODE_ENV === 'production', maxAge: 7 * 86400 });
  res.cookies.set('links_view', '', { path: '/', maxAge: 0 });
  return res;
}

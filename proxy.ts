import { NextRequest, NextResponse } from 'next/server';
import { verify, tenantOf, SESSION_COOKIE } from '@/lib/auth';

// Every page and API route requires a valid signed session, except login itself.
// Tenant isolation: the tenant comes from the signed session user. A Bajaj session can only reach /bajaj/* and /api/bajaj/*;
// a Links session can never reach them.
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/api/auth/')) return NextResponse.next();
  const user = await verify(req.cookies.get(SESSION_COOKIE)?.value), tenant = tenantOf(user);
  const home = tenant === 'bajaj' ? '/bajaj/overview' : '/overview';
  if (pathname === '/login') return tenant ? NextResponse.redirect(new URL(home, req.url)) : NextResponse.next();
  if (!tenant) {
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
    const u = new URL('/login', req.url); u.searchParams.set('next', pathname); return NextResponse.redirect(u);
  }
  const bajajPath = pathname === '/bajaj' || pathname.startsWith('/bajaj/') || pathname.startsWith('/api/bajaj/');
  if (bajajPath !== (tenant === 'bajaj') && !(tenant === 'bajaj' && pathname.startsWith('/geo/'))) {
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Not available in this workspace' }, { status: 403 });
    return NextResponse.redirect(new URL(home, req.url));
  }
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next|linkslogo.png|favicon.ico).*)'] };

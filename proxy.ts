import { NextRequest, NextResponse } from 'next/server';
import { verify, SESSION_COOKIE } from '@/lib/auth';

// Every page and API route requires a valid signed session, except login itself.
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/api/auth/') || pathname === '/api/routecheck') return NextResponse.next();
  const user = await verify(req.cookies.get(SESSION_COOKIE)?.value);
  if (pathname === '/login') return user ? NextResponse.redirect(new URL('/overview', req.url)) : NextResponse.next();
  if (!user) {
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
    const u = new URL('/login', req.url); u.searchParams.set('next', pathname); return NextResponse.redirect(u);
  }
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next|linkslogo.png|favicon.ico).*)'] };

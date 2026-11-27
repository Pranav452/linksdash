import { NextRequest, NextResponse } from 'next/server';

// Demo auth: any credentials set a session cookie. Unauthenticated users are sent to /login.
export function proxy(req: NextRequest) {
  const authed = req.cookies.get('links_demo')?.value;
  const { pathname } = req.nextUrl;
  if (pathname === '/login') return authed ? NextResponse.redirect(new URL('/overview', req.url)) : NextResponse.next();
  if (!authed) { const u = new URL('/login', req.url); u.searchParams.set('next', pathname); return NextResponse.redirect(u); }
  return NextResponse.next();
}
export const config = { matcher: ['/((?!api|_next|linkslogo.png|favicon.ico).*)'] };

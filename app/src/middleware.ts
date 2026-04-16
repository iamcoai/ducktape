import { auth } from './lib/auth';
import { NextResponse } from 'next/server';

const publicPaths = [
  '/login',
  '/setup',
  '/api/auth',
  '/api/admin/crawl',
  '/api/admin/crawl/create-knowledge',
  // Knowledge V2 — public share download (token in URL is the auth)
  '/api/knowledge/share/',
];

// Portrait Studio ref-image is session-less with a signed URL (fal egress fetches it).
// The route itself validates the signature; we just let it pass the middleware auth gate.
const signedPaths = [
  '/api/portrait-studio/ref-image/',
];

export default auth((req) => {
  const { pathname } = req.nextUrl;

  const isPublic = publicPaths.some((p) => pathname.startsWith(p));
  if (isPublic) return NextResponse.next();

  const isSigned = signedPaths.some((p) => pathname.startsWith(p));
  if (isSigned) return NextResponse.next();

  const isLoggedIn = !!req.auth;

  if (!isLoggedIn) {
    // API routes return 401 JSON (OpenClaw pattern: sendUnauthorized)
    // Page routes redirect to login
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Admin-only routes
  const isAdminRoute =
    pathname.startsWith('/admin') ||
    pathname.startsWith('/approvals') ||
    pathname.startsWith('/portrait-studio') ||
    pathname.startsWith('/api/portrait-studio');
  if (isAdminRoute && req.auth?.user?.role !== 'ADMIN') {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    return NextResponse.redirect(new URL('/', req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/auth).*)'],
};

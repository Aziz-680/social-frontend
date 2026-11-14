import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  // In production the HttpOnly auth cookie belongs to the API subdomain, so it
  // is not included in requests to the frontend subdomain. Protected pages
  // validate the session through the API client instead.
  if (process.env.NEXT_PUBLIC_API_URL) {
    return NextResponse.next();
  }

  const token = request.cookies.get('token')?.value;
  const path = request.nextUrl.pathname;

  const isProtectedRoute = ['/feed', '/profile', '/friends', '/search', '/messages'].some((route) =>
    path === route || path.startsWith(`${route}/`),
  );
  const isPublicAuthRoute = path === '/login' || path === '/register' || path === '/';

  if (isProtectedRoute && !token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const isExpiredSessionRedirect = request.nextUrl.searchParams.get('sessionExpired') === '1';

  if (isPublicAuthRoute && token && !isExpiredSessionRedirect) {
    return NextResponse.redirect(new URL('/feed', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/register',
    '/feed',
    '/feed/:path*',
    '/profile',
    '/profile/:path*',
    '/friends',
    '/search',
    '/messages',
    '/messages/:path*',
  ],
};
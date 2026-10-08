import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/login') return NextResponse.next();

  const response   = NextResponse.next({ request });
  const authCookie = request.cookies.getAll().find(c => c.name === 'poolsar-access-token');

  if (!authCookie) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  try {
    const parts   = authCookie.value.split('.');
    const payload = JSON.parse(atob(parts[1]!));
    const role    = payload?.app_metadata?.user_role as string | undefined;

    if (!role || !['moderador', 'administrador'].includes(role)) {
      return NextResponse.redirect(new URL('/acceso-denegado', request.url));
    }

    if (role === 'moderador' && pathname.startsWith('/dashboard/admin')) {
      return NextResponse.redirect(new URL('/dashboard/moderacion', request.url));
    }

    return response;
  } catch {
    return NextResponse.redirect(new URL('/login', request.url));
  }
}

export const config = { matcher: ['/dashboard', '/dashboard/:path*'] };

// =============================================================================
// poolsar v0.1.0 — Middleware Next.js: Protección de rutas por rol
// Archivo: apps/web/middleware.ts (raíz del proyecto Next.js)
// =============================================================================
import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient }             from '@supabase/ssr';

// Rutas públicas (no requieren autenticación)
const PUBLIC_ROUTES = ['/login', '/'];

// Rutas por rol
const ROLE_ROUTES: Record<string, string[]> = {
  agente_policia:  ['/dashboard/sos', '/dashboard/incidentes'],
  moderador:       ['/dashboard/verificacion', '/dashboard/incidentes', '/dashboard/usuarios'],
  administrador:   ['/dashboard'],  // Acceso total
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Permitir rutas públicas
  if (PUBLIC_ROUTES.some((r) => pathname === r)) {
    return NextResponse.next();
  }

  // Crear cliente Supabase con cookies del request
  const response = NextResponse.next({ request });
  const supabase  = createServerClient(
    process.env['NEXT_PUBLIC_SUPABASE_URL']!,
    process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
    {
      cookies: {
        getAll:  () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  // No autenticado → redirigir a login
  if (!user) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Verificar rol
  const userRole = user.app_metadata?.['user_role'] as string | undefined;
  const rolesPermitidos = ['moderador', 'agente_policia', 'administrador'];

  if (!userRole || !rolesPermitidos.includes(userRole)) {
    // Conductor o pasajero intentando acceder al dashboard web
    return NextResponse.redirect(new URL('/acceso-denegado', request.url));
  }

  // Verificar acceso específico por ruta
  if (userRole !== 'administrador') {
    const rutasPermitidas = ROLE_ROUTES[userRole] ?? [];
    const tieneAcceso = rutasPermitidas.some((ruta) => pathname.startsWith(ruta));

    if (!tieneAcceso) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ['/dashboard/:path*', '/login'],
};

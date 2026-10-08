// =============================================================================
// poolsar — Middleware Next.js: Protección de rutas por rol
// Archivo: apps/web/middleware.ts (raíz del proyecto Next.js)
// La sesión es el JWT de la API propia en la cookie `poolsar-access-token`;
// se verifica firma y expiración con JWT_SECRET (sin llamadas a servicios externos).
// =============================================================================
import { NextResponse, type NextRequest } from 'next/server';
import { verifyJwt } from './lib/jwt';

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

  const token  = request.cookies.get('poolsar-access-token')?.value;
  const secret = process.env['JWT_SECRET'];
  const claims = token && secret ? await verifyJwt(token, secret) : null;

  // No autenticado (sin cookie, firma inválida o expirada) → login
  if (!claims) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Verificar rol
  const userRole = claims.app_metadata?.user_role;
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

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/login'],
};

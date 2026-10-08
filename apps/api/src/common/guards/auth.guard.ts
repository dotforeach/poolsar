// =============================================================================
// poolsar v0.1.0 — Guards de seguridad
// JwtAuthGuard + RolesGuard implementan el sistema de 5 roles
// =============================================================================
import {
  Injectable, CanActivate, ExecutionContext,
  UnauthorizedException, ForbiddenException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector }    from '@nestjs/core';
import { JwtService }   from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

type UserRole = 'conductor' | 'pasajero' | 'admin' | 'policia' | 'empresa' | 'agente_policia' | 'administrador' | 'moderador' | 'admin_organizacion';



// ---------------------------------------------------------------------------
// Decoradores para marcar rutas con roles requeridos
// ---------------------------------------------------------------------------
export const ROLES_KEY = 'roles';

/**
 * Declara los roles que pueden acceder a un endpoint.
 * @example @RequireRoles('conductor', 'administrador')
 */
export const RequireRoles = (...roles: UserRole[]) =>
  SetMetadata(ROLES_KEY, roles);

/**
 * Marca un endpoint como público (sin autenticación).
 * @example @Public()
 */
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

// ---------------------------------------------------------------------------
// Payload del JWT de Supabase
// El JWT de Supabase tiene esta estructura real:
// { sub, email, aud, role, app_metadata: { user_role }, iat, exp }
// user_role NO está en el raíz — viene en app_metadata.
// El guard lo mapea al raíz para que el resto del código lo use directamente.
// ---------------------------------------------------------------------------
export interface JwtPayload {
  sub:          string;       // auth.uid — UUID del usuario en auth.users
  email:        string;
  user_role:    UserRole;     // Mapeado desde app_metadata.user_role al verificar
  app_metadata?: { user_role: UserRole; [key: string]: unknown };
  iat:          number;
  exp:          number;
}

// ---------------------------------------------------------------------------
// Guard 1: JwtAuthGuard
// Verifica el token JWT en el header Authorization: Bearer <token>
// Si el endpoint está marcado con @Public(), lo deja pasar.
// ---------------------------------------------------------------------------
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService:    JwtService,
    private readonly configService: ConfigService,
    private readonly reflector:     Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Endpoints públicos no requieren token
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const token   = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('Token de autenticación requerido.');
    }

    try {
      const raw = await this.jwtService.verifyAsync<Record<string, unknown>>(token, {
        secret:     this.configService.getOrThrow<string>('JWT_SECRET'),
        algorithms: ['HS256'],
      });

      // Supabase pone el rol en app_metadata, no en el raíz del JWT.
      // Lo mapeamos al raíz para que RolesGuard y @CurrentUser lo usen de forma uniforme.
      const appMeta   = raw['app_metadata'] as Record<string, unknown> | undefined;
      const userRole  = (appMeta?.['user_role'] ?? raw['user_role'] ?? '') as string;

      const payload: JwtPayload = {
        sub:          raw['sub']   as string,
        email:        raw['email'] as string,
        user_role:    userRole     as UserRole,
        app_metadata: appMeta     as JwtPayload['app_metadata'],
        iat:          raw['iat']   as number,
        exp:          raw['exp']   as number,
      };

      request.user = payload;
    } catch {
      throw new UnauthorizedException('Token inválido o expirado.');
    }

    return true;
  }

  private extractToken(request: Record<string, unknown>): string | null {
    const headers = request['headers'] as Record<string, string> | undefined;
    const authHeader = headers?.['authorization'] ?? '';
    const [type, token] = authHeader.split(' ');
    return type === 'Bearer' ? (token ?? null) : null;
  }
}

// ---------------------------------------------------------------------------
// Guard 2: RolesGuard
// Verifica que el usuario autenticado tenga alguno de los roles requeridos.
// Debe usarse DESPUÉS de JwtAuthGuard (el payload ya está en request.user).
// ---------------------------------------------------------------------------
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Si el endpoint no tiene @RequireRoles, cualquier usuario autenticado puede acceder
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user    = request.user as JwtPayload | undefined;

    if (!user?.user_role) {
      throw new ForbiddenException('No tienes permisos para acceder a este recurso.');
    }

    const hasRole = requiredRoles.includes(user.user_role);
    if (!hasRole) {
      throw new ForbiddenException(
        `Acceso denegado. Roles permitidos: ${requiredRoles.join(', ')}.`
      );
    }

    return true;
  }
}

"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RolesGuard = exports.JwtAuthGuard = exports.Public = exports.IS_PUBLIC_KEY = exports.RequireRoles = exports.ROLES_KEY = void 0;
// =============================================================================
// poolsar v0.1.0 — Guards de seguridad
// JwtAuthGuard + RolesGuard implementan el sistema de 5 roles
// =============================================================================
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const jwt_1 = require("@nestjs/jwt");
const config_1 = require("@nestjs/config");
// ---------------------------------------------------------------------------
// Decoradores para marcar rutas con roles requeridos
// ---------------------------------------------------------------------------
exports.ROLES_KEY = 'roles';
/**
 * Declara los roles que pueden acceder a un endpoint.
 * @example @RequireRoles('conductor', 'administrador')
 */
const RequireRoles = (...roles) => (0, common_1.SetMetadata)(exports.ROLES_KEY, roles);
exports.RequireRoles = RequireRoles;
/**
 * Marca un endpoint como público (sin autenticación).
 * @example @Public()
 */
exports.IS_PUBLIC_KEY = 'isPublic';
const Public = () => (0, common_1.SetMetadata)(exports.IS_PUBLIC_KEY, true);
exports.Public = Public;
// ---------------------------------------------------------------------------
// Guard 1: JwtAuthGuard
// Verifica el token JWT en el header Authorization: Bearer <token>
// Si el endpoint está marcado con @Public(), lo deja pasar.
// ---------------------------------------------------------------------------
let JwtAuthGuard = class JwtAuthGuard {
    constructor(jwtService, configService, reflector) {
        this.jwtService = jwtService;
        this.configService = configService;
        this.reflector = reflector;
    }
    async canActivate(context) {
        // Endpoints públicos no requieren token
        const isPublic = this.reflector.getAllAndOverride(exports.IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (isPublic)
            return true;
        const request = context.switchToHttp().getRequest();
        const token = this.extractToken(request);
        if (!token) {
            throw new common_1.UnauthorizedException('Token de autenticación requerido.');
        }
        try {
            const raw = await this.jwtService.verifyAsync(token, {
                secret: this.configService.getOrThrow('SUPABASE_JWT_SECRET'),
            });
            // Supabase pone el rol en app_metadata, no en el raíz del JWT.
            // Lo mapeamos al raíz para que RolesGuard y @CurrentUser lo usen de forma uniforme.
            const appMeta = raw['app_metadata'];
            const userRole = (appMeta?.['user_role'] ?? raw['user_role'] ?? '');
            const payload = {
                sub: raw['sub'],
                email: raw['email'],
                user_role: userRole,
                app_metadata: appMeta,
                iat: raw['iat'],
                exp: raw['exp'],
            };
            request.user = payload;
        }
        catch {
            throw new common_1.UnauthorizedException('Token inválido o expirado.');
        }
        return true;
    }
    extractToken(request) {
        const headers = request['headers'];
        const authHeader = headers?.['authorization'] ?? '';
        const [type, token] = authHeader.split(' ');
        return type === 'Bearer' ? (token ?? null) : null;
    }
};
exports.JwtAuthGuard = JwtAuthGuard;
exports.JwtAuthGuard = JwtAuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [jwt_1.JwtService,
        config_1.ConfigService,
        core_1.Reflector])
], JwtAuthGuard);
// ---------------------------------------------------------------------------
// Guard 2: RolesGuard
// Verifica que el usuario autenticado tenga alguno de los roles requeridos.
// Debe usarse DESPUÉS de JwtAuthGuard (el payload ya está en request.user).
// ---------------------------------------------------------------------------
let RolesGuard = class RolesGuard {
    constructor(reflector) {
        this.reflector = reflector;
    }
    canActivate(context) {
        const requiredRoles = this.reflector.getAllAndOverride(exports.ROLES_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        // Si el endpoint no tiene @RequireRoles, cualquier usuario autenticado puede acceder
        if (!requiredRoles || requiredRoles.length === 0)
            return true;
        const request = context.switchToHttp().getRequest();
        const user = request.user;
        if (!user?.user_role) {
            throw new common_1.ForbiddenException('No tienes permisos para acceder a este recurso.');
        }
        const hasRole = requiredRoles.includes(user.user_role);
        if (!hasRole) {
            throw new common_1.ForbiddenException(`Acceso denegado. Roles permitidos: ${requiredRoles.join(', ')}.`);
        }
        return true;
    }
};
exports.RolesGuard = RolesGuard;
exports.RolesGuard = RolesGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [core_1.Reflector])
], RolesGuard);
//# sourceMappingURL=auth.guard.js.map
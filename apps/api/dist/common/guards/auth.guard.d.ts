import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
type UserRole = string;
export declare const ROLES_KEY = "roles";
/**
 * Declara los roles que pueden acceder a un endpoint.
 * @example @RequireRoles('conductor', 'administrador')
 */
export declare const RequireRoles: (...roles: UserRole[]) => import("@nestjs/common").CustomDecorator<string>;
/**
 * Marca un endpoint como público (sin autenticación).
 * @example @Public()
 */
export declare const IS_PUBLIC_KEY = "isPublic";
export declare const Public: () => import("@nestjs/common").CustomDecorator<string>;
export interface JwtPayload {
    sub: string;
    email: string;
    user_role: UserRole;
    app_metadata?: {
        user_role: UserRole;
        [key: string]: unknown;
    };
    iat: number;
    exp: number;
}
export declare class JwtAuthGuard implements CanActivate {
    private readonly jwtService;
    private readonly configService;
    private readonly reflector;
    constructor(jwtService: JwtService, configService: ConfigService, reflector: Reflector);
    canActivate(context: ExecutionContext): Promise<boolean>;
    private extractToken;
}
export declare class RolesGuard implements CanActivate {
    private readonly reflector;
    constructor(reflector: Reflector);
    canActivate(context: ExecutionContext): boolean;
}
export {};

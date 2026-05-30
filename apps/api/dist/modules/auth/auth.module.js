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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var AuthService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthModule = exports.AuthController = exports.AuthService = exports.RefreshDto = exports.LoginDto = exports.RegisterDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0 — Módulo Auth
// Login/registro via Supabase Auth + creación de perfil por rol.
// Inyecta el user_role en el JWT para que RolesGuard funcione.
// =============================================================================
const common_1 = require("@nestjs/common");
const common_2 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const supabase_js_1 = require("@supabase/supabase-js");
const class_validator_1 = require("class-validator");
const auth_guard_1 = require("../../common/guards/auth.guard");
// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
class RegisterDto {
}
exports.RegisterDto = RegisterDto;
__decorate([
    (0, class_validator_1.IsEmail)(),
    __metadata("design:type", String)
], RegisterDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(8),
    (0, class_validator_1.MaxLength)(72),
    __metadata("design:type", String)
], RegisterDto.prototype, "password", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], RegisterDto.prototype, "fullName", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(['conductor', 'pasajero']),
    __metadata("design:type", Object)
], RegisterDto.prototype, "role", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RegisterDto.prototype, "phone", void 0);
class LoginDto {
}
exports.LoginDto = LoginDto;
__decorate([
    (0, class_validator_1.IsEmail)(),
    __metadata("design:type", String)
], LoginDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(8),
    __metadata("design:type", String)
], LoginDto.prototype, "password", void 0);
class RefreshDto {
}
exports.RefreshDto = RefreshDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RefreshDto.prototype, "refreshToken", void 0);
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let AuthService = AuthService_1 = class AuthService {
    constructor(config) {
        this.config = config;
        this.logger = new common_2.Logger(AuthService_1.name);
        // Cliente REST para queries a PostgREST
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
        // Cliente Supabase original para operaciones de auth.admin
        this.supabaseAuth = (0, supabase_js_1.createClient)(this.config.getOrThrow('SUPABASE_URL'), this.config.getOrThrow('SERVICE_ROLE_KEY'));
    }
    /**
     * Registro de conductor o pasajero.
     * 1. Crea el usuario en auth.users de Supabase
     * 2. Crea el registro en public.users con el rol
     * 3. Crea el perfil extendido (conductores o pasajeros)
     * 4. Inyecta el user_role como custom claim en el JWT
     */
    async register(dto) {
        const supabaseUrl = this.config.getOrThrow('SUPABASE_URL');
        const serviceKey = this.config.getOrThrow('SERVICE_ROLE_KEY');
        // 1. Crear usuario en GoTrue via fetch directo
        const gotrueRes = await fetch(`${supabaseUrl}/admin/users`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${serviceKey}`,
                'apikey': serviceKey,
            },
            body: JSON.stringify({
                email: dto.email,
                password: dto.password,
                email_confirm: true,
                app_metadata: { user_role: dto.role },
                user_metadata: { full_name: dto.fullName, phone: dto.phone },
            }),
        });
        const gotrueText = await gotrueRes.text();
        if (!gotrueRes.ok) {
            const gotrueErr = gotrueText ? JSON.parse(gotrueText) : { msg: 'Error GoTrue' };
            if ((gotrueErr.msg || '').includes('already registered') || gotrueRes.status === 422) {
                throw new common_1.BadRequestException('El email ya está registrado.');
            }
            throw new common_1.BadRequestException(gotrueErr.msg || 'Error creando usuario.');
        }
        const authData = JSON.parse(gotrueText);
        try {
            // 2. Crear registro en public.users
            const { data: publicUser, error: userError } = await this.supabase
                .from('users')
                .insert({
                auth_id: authData.id,
                role: dto.role,
                email: dto.email,
                full_name: dto.fullName,
                phone: dto.phone ?? null,
                account_status: 'activo',
            })
                .select()
                .single();
            if (userError)
                throw new Error(userError.message);
            // 3. Crear perfil extendido
            if (dto.role === 'conductor') {
                await this.supabase.from('conductores').insert({ user_id: publicUser.id });
            }
            else {
                await this.supabase.from('pasajeros').insert({ user_id: publicUser.id });
            }
            // 4. Crear suscripción Free automáticamente para conductores
            if (dto.role === 'conductor') {
                const { data: planFree } = await this.supabase
                    .from('planes').select('id').eq('tipo', 'free').single();
                if (planFree) {
                    const now = new Date();
                    const fin = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                    await this.supabase.from('suscripciones').insert({
                        conductor_id: publicUser.id,
                        plan_tipo: 'free',
                        rides_disponibles: 8,
                        rides_usados: 0,
                        periodo_inicio: now.toISOString().split('T')[0],
                        periodo_fin: fin.toISOString().split('T')[0],
                        estado: 'activa',
                        metodo_pago: 'ninguno',
                        monto: 0,
                    });
                }
            }
            this.logger.log(`Nuevo usuario registrado: ${dto.email} (${dto.role})`);
            return { message: 'Usuario registrado exitosamente.', userId: authData.id };
        }
        catch (err) {
            // Rollback: eliminar usuario de GoTrue si falla la DB
            await fetch(`${supabaseUrl}/admin/users/${authData.id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${serviceKey}`, 'apikey': serviceKey },
            });
            throw new common_1.BadRequestException(err.message || 'Error creando perfil de usuario.');
        }
    }
    async login(dto) {
        // Llamar directamente a GoTrue (supabase-js agrega /auth/v1 automaticamente)
        const gotrueUrl = this.config.getOrThrow('SUPABASE_URL');
        const gotrueRes = await fetch(`${gotrueUrl}/token?grant_type=password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: dto.email, password: dto.password }),
        });
        const gotrueText = await gotrueRes.text();
        const gotrueData = JSON.parse(gotrueText);
        if (!gotrueRes.ok || !gotrueData.access_token) {
            throw new common_1.UnauthorizedException('Email o contrasena incorrectos.');
        }
        const data = {
            user: {
                id: gotrueData.user?.id,
                email: gotrueData.user?.email,
                app_metadata: gotrueData.user?.app_metadata,
            },
            session: {
                access_token: gotrueData.access_token,
                refresh_token: gotrueData.refresh_token,
                expires_in: gotrueData.expires_in,
            },
        };
        const error = null;
        // Obtener public.users.id — necesario para filtros de notificaciones Realtime
        const { data: publicUser } = await this.supabase
            .from('users')
            .select('id')
            .eq('auth_id', data.user.id)
            .single();
        return {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresIn: data.session.expires_in,
            user: {
                id: data.user.id, // auth_id — para el JWT sub
                publicUserId: publicUser?.id ?? null, // public.users.id — para notificaciones
                email: data.user.email,
                userRole: data.user.app_metadata['user_role'],
            },
        };
    }
    /**
     * Renovar el access_token usando el refresh_token.
     */
    async refresh(dto) {
        const supabaseUrl = this.config.getOrThrow('SUPABASE_URL');
        const res = await fetch(`${supabaseUrl}/token?grant_type=refresh_token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh_token: dto.refreshToken }),
        });
        if (!res.ok)
            throw new common_1.UnauthorizedException('Refresh token inválido o expirado.');
        const data = await res.json();
        if (!data.access_token)
            throw new common_1.UnauthorizedException('Refresh token inválido o expirado.');
        return {
            accessToken: data.access_token,
            refreshToken: data.refresh_token,
            expiresIn: data.expires_in,
        };
    }
    async logout(accessToken) {
        const supabaseUrl = this.config.getOrThrow('SUPABASE_URL');
        await fetch(`${supabaseUrl}/logout`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${accessToken}` },
        }).catch(() => { });
        return { message: 'Sesión cerrada exitosamente.' };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = AuthService_1 = __decorate([
    (0, common_2.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], AuthService);
// ---------------------------------------------------------------------------
let AuthController = class AuthController {
    constructor(authService) {
        this.authService = authService;
    }
    register(dto) {
        return this.authService.register(dto);
    }
    login(dto) {
        return this.authService.login(dto);
    }
    logoutHandler(body) {
        return this.authService.logout(body.token ?? '');
    }
    refresh(dto) {
        return this.authService.refresh(dto);
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, common_1.Post)('register'),
    (0, auth_guard_1.Public)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Registro de conductor o pasajero' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RegisterDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "register", null);
__decorate([
    (0, common_1.Post)('login'),
    (0, auth_guard_1.Public)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Login con email y contraseña' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [LoginDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "login", null);
__decorate([
    (0, common_1.Post)('logout'),
    (0, swagger_1.ApiOperation)({ summary: 'Cerrar sesión' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "logoutHandler", null);
__decorate([
    (0, common_1.Post)('refresh'),
    (0, auth_guard_1.Public)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Renovar access token' }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RefreshDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "refresh", null);
exports.AuthController = AuthController = __decorate([
    (0, swagger_1.ApiTags)('Auth'),
    (0, common_1.Controller)('auth'),
    __metadata("design:paramtypes", [AuthService])
], AuthController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_3 = require("@nestjs/common");
let AuthModule = class AuthModule {
};
exports.AuthModule = AuthModule;
exports.AuthModule = AuthModule = __decorate([
    (0, common_3.Module)({
        controllers: [AuthController],
        providers: [AuthService],
        exports: [AuthService],
    })
], AuthModule);
//# sourceMappingURL=auth.module.js.map
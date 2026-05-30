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
var AdminService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminModule = exports.AdminController = exports.AdminService = exports.CreateRolPrivilegiadoDto = void 0;
const supabase_js_1 = require("@supabase/supabase-js");
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0 — Módulo Admin
// Acceso total: métricas financieras, logs de auditoría, gestión de roles.
// Solo accesible para: administrador.
// =============================================================================
const common_1 = require("@nestjs/common");
const common_2 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const auth_guard_1 = require("../../common/guards/auth.guard");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
class CreateRolPrivilegiadoDto {
}
exports.CreateRolPrivilegiadoDto = CreateRolPrivilegiadoDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateRolPrivilegiadoDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(['moderador', 'agente_policia', 'administrador']),
    __metadata("design:type", Object)
], CreateRolPrivilegiadoDto.prototype, "role", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateRolPrivilegiadoDto.prototype, "fullName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateRolPrivilegiadoDto.prototype, "badgeNumero", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateRolPrivilegiadoDto.prototype, "unidad", void 0);
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let AdminService = AdminService_1 = class AdminService {
    constructor(config) {
        this.config = config;
        this.logger = new common_2.Logger(AdminService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
        this.supabaseAuth = (0, supabase_js_1.createClient)(this.config.getOrThrow('SUPABASE_URL'), this.config.getOrThrow('SERVICE_ROLE_KEY'));
        this.supabaseAuth = (0, supabase_js_1.createClient)(this.config.getOrThrow('SUPABASE_URL'), this.config.getOrThrow('SERVICE_ROLE_KEY'));
    }
    // ---------------------------------------------------------------------------
    // Métricas del sistema
    // ---------------------------------------------------------------------------
    async getDashboardMetrics() {
        const hoy = new Date().toISOString().split('T')[0];
        const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
            .toISOString().split('T')[0];
        const [totalUsuarios, conductoresActivos, pasajerosActivos, ridesCompletadosHoy, ridesCompletadosMes, suscripcionesActivas, ingresosMes, sosActivosMes, incidentesAbiertos,] = await Promise.all([
            this.supabase.from('users').select('id', { count: 'exact', head: true }),
            this.supabase.from('users').select('id', { count: 'exact', head: true })
                .eq('role', 'conductor').eq('account_status', 'activo'),
            this.supabase.from('users').select('id', { count: 'exact', head: true })
                .eq('role', 'pasajero').eq('account_status', 'activo'),
            this.supabase.from('rides').select('id', { count: 'exact', head: true })
                .eq('estado', 'completado').gte('completado_en', hoy),
            this.supabase.from('rides').select('id', { count: 'exact', head: true })
                .eq('estado', 'completado').gte('completado_en', inicioMes),
            this.supabase.from('suscripciones').select('id', { count: 'exact', head: true })
                .eq('estado', 'activa'),
            this.supabase.from('pagos').select('monto')
                .eq('estado', 'completado').gte('created_at', inicioMes),
            this.supabase.from('sos_alertas').select('id', { count: 'exact', head: true })
                .gte('activado_en', inicioMes),
            this.supabase.from('incidentes').select('id', { count: 'exact', head: true })
                .eq('estado', 'abierto'),
        ]);
        const ingresosTotalMes = (ingresosMes.data ?? [])
            .reduce((sum, p) => sum + Number(p.monto), 0);
        return {
            usuarios: {
                total: totalUsuarios.count ?? 0,
                conductoresActivos: conductoresActivos.count ?? 0,
                pasajerosActivos: pasajerosActivos.count ?? 0,
            },
            rides: {
                completadosHoy: ridesCompletadosHoy.count ?? 0,
                completadosMes: ridesCompletadosMes.count ?? 0,
            },
            finanzas: {
                suscripcionesActivas: suscripcionesActivas.count ?? 0,
                ingresosMesUsd: ingresosTotalMes,
            },
            seguridad: {
                sosActivadosMes: sosActivosMes.count ?? 0,
                incidentesAbiertos: incidentesAbiertos.count ?? 0,
            },
        };
    }
    // ---------------------------------------------------------------------------
    // Audit log — solo admin puede ver
    // ---------------------------------------------------------------------------
    async getAuditLog(page = 1, limit = 50, accion) {
        let query = this.supabase
            .from('audit_log')
            .select(`
        *,
        users (full_name, email, role)
      `, { count: 'exact' })
            .order('created_at', { ascending: false })
            .range((page - 1) * limit, page * limit - 1);
        if (accion)
            query = query.eq('accion', accion);
        const { data, count } = await query;
        return {
            data: data ?? [],
            total: count ?? 0,
            page,
            totalPages: Math.ceil((count ?? 0) / limit),
        };
    }
    // ---------------------------------------------------------------------------
    // Gestión de roles privilegiados (moderador, agente, admin)
    // Solo admin puede crear estos roles
    // ---------------------------------------------------------------------------
    async crearRolPrivilegiado(adminAuthId, dto) {
        const { data: adminUser } = await this.supabase
            .from('users').select('id').eq('auth_id', adminAuthId).single();
        // 1. Crear en Supabase Auth via fetch directo
        const supabaseUrl = this.config.getOrThrow('SUPABASE_URL');
        const serviceKey = this.config.getOrThrow('SERVICE_ROLE_KEY');
        const tempPassword = `Poolsar@${Math.random().toString(36).slice(-8)}2025!`;
        const gotrueRes = await fetch(`${supabaseUrl}/admin/users`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${serviceKey}`,
                'apikey': serviceKey,
            },
            body: JSON.stringify({
                email: dto.email,
                password: tempPassword,
                email_confirm: true,
                app_metadata: { user_role: dto.role },
                user_metadata: { full_name: dto.fullName },
            }),
        });
        if (!gotrueRes.ok) {
            const err = await gotrueRes.json().catch(() => ({ msg: 'Error GoTrue' }));
            throw new common_2.NotFoundException(`Error creando usuario: ${err.msg || gotrueRes.statusText}`);
        }
        const authData = { user: await gotrueRes.json() };
        // 2. Crear en public.users
        const { data: user, error: userError } = await this.supabase
            .from('users')
            .insert({
            auth_id: authData.user.id,
            role: dto.role,
            email: dto.email,
            full_name: dto.fullName,
            account_status: 'activo',
        })
            .select('id')
            .single();
        if (userError) {
            await fetch(`${supabaseUrl}/admin/users/${authData.user.id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${serviceKey}`, 'apikey': serviceKey },
            }).catch(() => { });
            throw new common_2.NotFoundException('Error creando perfil de usuario.');
        }
        // 3. Crear perfil específico del rol
        if (dto.role === 'moderador') {
            await this.supabase.from('moderadores').insert({ user_id: user.id });
        }
        else if (dto.role === 'agente_policia') {
            if (!dto.badgeNumero)
                throw new common_2.NotFoundException('Badge número requerido para agentes.');
            await this.supabase.from('agentes_policia').insert({
                user_id: user.id,
                badge_numero: dto.badgeNumero,
                unidad: dto.unidad ?? null,
            });
        }
        else if (dto.role === 'administrador') {
            await this.supabase.from('administradores').insert({ user_id: user.id });
        }
        // 4. Audit log
        await this.supabase.from('audit_log').insert({
            usuario_id: adminUser?.id,
            accion: 'crear_rol_privilegiado',
            tabla_afectada: 'users',
            registro_id: user.id,
            datos_despues: { email: dto.email, role: dto.role },
        });
        this.logger.log(`Rol privilegiado creado: ${dto.email} (${dto.role}) por admin`);
        return {
            message: `Usuario ${dto.role} creado. Se enviará email con contraseña temporal.`,
            userId: user.id,
            tempPassword, // Solo mostrar en dev. En prod: enviar por email.
        };
    }
    // Listado de todos los usuarios con roles privilegiados
    async getRolesPrivilegiados() {
        const { data } = await this.supabase
            .from('users')
            .select('id, full_name, email, role, account_status, created_at')
            .in('role', ['moderador', 'agente_policia', 'administrador'])
            .order('role')
            .order('full_name');
        return data ?? [];
    }
};
exports.AdminService = AdminService;
exports.AdminService = AdminService = AdminService_1 = __decorate([
    (0, common_2.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], AdminService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let AdminController = class AdminController {
    constructor(adminService) {
        this.adminService = adminService;
    }
    metrics() {
        return this.adminService.getDashboardMetrics();
    }
    auditLog(page = 1, accion) {
        return this.adminService.getAuditLog(page, 50, accion);
    }
    rolesPrivilegiados() {
        return this.adminService.getRolesPrivilegiados();
    }
    crearRolPrivilegiado(user, dto) {
        return this.adminService.crearRolPrivilegiado(user.sub, dto);
    }
};
exports.AdminController = AdminController;
__decorate([
    (0, common_1.Get)('metrics'),
    (0, swagger_1.ApiOperation)({ summary: 'Métricas del sistema (admin)' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "metrics", null);
__decorate([
    (0, common_1.Get)('audit-log'),
    (0, swagger_1.ApiOperation)({ summary: 'Log de auditoría (admin)' }),
    __param(0, (0, common_1.Query)('page')),
    __param(1, (0, common_1.Query)('accion')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "auditLog", null);
__decorate([
    (0, common_1.Get)('roles-privilegiados'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver moderadores, agentes y admins' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "rolesPrivilegiados", null);
__decorate([
    (0, common_1.Post)('roles-privilegiados'),
    (0, swagger_1.ApiOperation)({ summary: 'Crear moderador, agente de policía o admin' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateRolPrivilegiadoDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "crearRolPrivilegiado", null);
exports.AdminController = AdminController = __decorate([
    (0, swagger_1.ApiTags)('Administración'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, auth_guard_1.RequireRoles)('administrador'),
    (0, common_1.Controller)('admin'),
    __metadata("design:paramtypes", [AdminService])
], AdminController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_3 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
let AdminModule = class AdminModule {
};
exports.AdminModule = AdminModule;
exports.AdminModule = AdminModule = __decorate([
    (0, common_3.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (c) => ({
                    secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
                }),
            }),
        ],
        controllers: [AdminController],
        providers: [AdminService],
        exports: [AdminService],
    })
], AdminModule);
//# sourceMappingURL=admin.module.js.map
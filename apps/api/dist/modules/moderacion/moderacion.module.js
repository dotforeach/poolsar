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
var ModerationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ModerationModule = exports.ModerationController = exports.ModerationService = exports.ActualizarIncidenteDto = exports.CrearIncidenteDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0 — Módulo Moderación
// Gestión de incidentes, cola de verificación, reportes entre usuarios.
// Solo accesible para roles: moderador y administrador.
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
class CrearIncidenteDto {
}
exports.CrearIncidenteDto = CrearIncidenteDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearIncidenteDto.prototype, "rideId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearIncidenteDto.prototype, "reportadoContra", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearIncidenteDto.prototype, "titulo", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearIncidenteDto.prototype, "descripcion", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    __metadata("design:type", Array)
], CrearIncidenteDto.prototype, "evidenciaUrls", void 0);
class ActualizarIncidenteDto {
}
exports.ActualizarIncidenteDto = ActualizarIncidenteDto;
__decorate([
    (0, class_validator_1.IsEnum)(['en_revision', 'resuelto', 'cerrado', 'escalado']),
    __metadata("design:type", String)
], ActualizarIncidenteDto.prototype, "estado", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ActualizarIncidenteDto.prototype, "resolucion", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ActualizarIncidenteDto.prototype, "asignadoA", void 0);
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let ModerationService = ModerationService_1 = class ModerationService {
    constructor(config) {
        this.config = config;
        this.logger = new common_2.Logger(ModerationService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
    }
    // ---------------------------------------------------------------------------
    // Incidentes — cualquier usuario puede reportar
    // ---------------------------------------------------------------------------
    async crearIncidente(authId, dto) {
        const { data: user } = await this.supabase
            .from('users').select('id').eq('auth_id', authId).single();
        if (!user)
            throw new common_2.NotFoundException('Usuario no encontrado.');
        const { data, error } = await this.supabase
            .from('incidentes')
            .insert({
            ride_id: dto.rideId ?? null,
            reportado_por: user.id,
            reportado_contra: dto.reportadoContra ?? null,
            titulo: dto.titulo,
            descripcion: dto.descripcion,
            evidencia_urls: dto.evidenciaUrls ?? [],
            estado: 'abierto',
        })
            .select()
            .single();
        if (error)
            throw new common_2.NotFoundException('Error creando incidente.');
        this.logger.log(`Incidente creado: ${data.id} por ${user.id}`);
        return data;
    }
    async getIncidentes(estado, page = 1, limit = 20) {
        let query = this.supabase
            .from('incidentes')
            .select(`
        *,
        reportador:users!reportado_por (full_name, email, role),
        acusado:users!reportado_contra (full_name, email, role),
        rides (id, estado, hora_salida)
      `, { count: 'exact' })
            .order('created_at', { ascending: false })
            .range((page - 1) * limit, page * limit - 1);
        if (estado)
            query = query.eq('estado', estado);
        const { data, count, error } = await query;
        if (error)
            throw new common_2.NotFoundException('Error obteniendo incidentes.');
        return {
            data: data ?? [],
            total: count ?? 0,
            page,
            totalPages: Math.ceil((count ?? 0) / limit),
        };
    }
    async getIncidente(id) {
        const { data, error } = await this.supabase
            .from('incidentes')
            .select(`
        *,
        reportador:users!reportado_por (*),
        acusado:users!reportado_contra (*),
        rides (*)
      `)
            .eq('id', id)
            .single();
        if (error)
            throw new common_2.NotFoundException('Incidente no encontrado.');
        return data;
    }
    async actualizarIncidente(moderadorAuthId, id, dto) {
        const { data: mod } = await this.supabase
            .from('users').select('id').eq('auth_id', moderadorAuthId).single();
        const updates = {
            estado: dto.estado,
            asignado_a: dto.asignadoA ?? mod?.id,
        };
        if (dto.resolucion) {
            updates['resolucion'] = dto.resolucion;
            updates['resuelto_en'] = new Date().toISOString();
        }
        const { data, error } = await this.supabase
            .from('incidentes')
            .update(updates)
            .eq('id', id)
            .select()
            .single();
        if (error)
            throw new common_2.NotFoundException('Incidente no encontrado.');
        await this.supabase.from('audit_log').insert({
            usuario_id: mod?.id,
            accion: `incidente_${dto.estado}`,
            tabla_afectada: 'incidentes',
            registro_id: id,
            datos_despues: updates,
        });
        return data;
    }
    // ---------------------------------------------------------------------------
    // Cola de verificación — documentos y vehículos pendientes
    // ---------------------------------------------------------------------------
    async getColaVerificacion() {
        const [docs, vehiculos] = await Promise.all([
            this.supabase
                .from('documentos_identidad')
                .select(`
          id, tipo, numero, estado, created_at,
          users (id, full_name, email, role)
        `)
                .eq('estado', 'pendiente')
                .order('created_at', { ascending: true })
                .limit(50),
            this.supabase
                .from('vehiculos')
                .select(`
          id, marca, modelo, anio, placa, color, verificado, created_at,
          conductores (
            users (full_name, email)
          )
        `)
                .eq('verificado', false)
                .order('created_at', { ascending: true })
                .limit(50),
        ]);
        return {
            documentosPendientes: docs.data ?? [],
            vehiculosPendientes: vehiculos.data ?? [],
            total: (docs.data?.length ?? 0) + (vehiculos.data?.length ?? 0),
        };
    }
    // ---------------------------------------------------------------------------
    // Estadísticas para el panel del moderador
    // ---------------------------------------------------------------------------
    async getEstadisticas() {
        const [incidentesAbiertos, docsPendientes, vehiculosPendientes, cuentasSuspendidas] = await Promise.all([
            this.supabase
                .from('incidentes')
                .select('id', { count: 'exact', head: true })
                .eq('estado', 'abierto'),
            this.supabase
                .from('documentos_identidad')
                .select('id', { count: 'exact', head: true })
                .eq('estado', 'pendiente'),
            this.supabase
                .from('vehiculos')
                .select('id', { count: 'exact', head: true })
                .eq('verificado', false),
            this.supabase
                .from('users')
                .select('id', { count: 'exact', head: true })
                .eq('account_status', 'suspendido_temporal'),
        ]);
        return {
            incidentesAbiertos: incidentesAbiertos.count ?? 0,
            documentosPendientes: docsPendientes.count ?? 0,
            vehiculosPendientes: vehiculosPendientes.count ?? 0,
            cuentasSuspendidas: cuentasSuspendidas.count ?? 0,
        };
    }
};
exports.ModerationService = ModerationService;
exports.ModerationService = ModerationService = ModerationService_1 = __decorate([
    (0, common_2.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], ModerationService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let ModerationController = class ModerationController {
    constructor(service) {
        this.service = service;
    }
    // Cualquier usuario puede crear un incidente
    crear(user, dto) {
        return this.service.crearIncidente(user.sub, dto);
    }
    getIncidentes(estado, page = 1) {
        return this.service.getIncidentes(estado, page);
    }
    getIncidente(id) {
        return this.service.getIncidente(id);
    }
    actualizar(user, id, dto) {
        return this.service.actualizarIncidente(user.sub, id, dto);
    }
    colaVerificacion() {
        return this.service.getColaVerificacion();
    }
    estadisticas() {
        return this.service.getEstadisticas();
    }
};
exports.ModerationController = ModerationController;
__decorate([
    (0, common_1.Post)('incidentes'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Reportar un incidente' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CrearIncidenteDto]),
    __metadata("design:returntype", void 0)
], ModerationController.prototype, "crear", null);
__decorate([
    (0, common_1.Get)('incidentes'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiQuery)({ name: 'estado', required: false }),
    (0, swagger_1.ApiQuery)({ name: 'page', required: false }),
    (0, swagger_1.ApiOperation)({ summary: 'Listar incidentes (moderador)' }),
    __param(0, (0, common_1.Query)('estado')),
    __param(1, (0, common_1.Query)('page')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number]),
    __metadata("design:returntype", void 0)
], ModerationController.prototype, "getIncidentes", null);
__decorate([
    (0, common_1.Get)('incidentes/:id'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver detalle de incidente' }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ModerationController.prototype, "getIncidente", null);
__decorate([
    (0, common_1.Patch)('incidentes/:id'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Actualizar estado de incidente (moderador)' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, ActualizarIncidenteDto]),
    __metadata("design:returntype", void 0)
], ModerationController.prototype, "actualizar", null);
__decorate([
    (0, common_1.Get)('cola-verificacion'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver cola de documentos y vehículos pendientes' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ModerationController.prototype, "colaVerificacion", null);
__decorate([
    (0, common_1.Get)('estadisticas'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Estadísticas del panel de moderación' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ModerationController.prototype, "estadisticas", null);
exports.ModerationController = ModerationController = __decorate([
    (0, swagger_1.ApiTags)('Moderación'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, common_1.Controller)('moderation'),
    __metadata("design:paramtypes", [ModerationService])
], ModerationController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_3 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
let ModerationModule = class ModerationModule {
};
exports.ModerationModule = ModerationModule;
exports.ModerationModule = ModerationModule = __decorate([
    (0, common_3.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (c) => ({
                    secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
                }),
            }),
        ],
        controllers: [ModerationController],
        providers: [ModerationService],
        exports: [ModerationService],
    })
], ModerationModule);
//# sourceMappingURL=moderacion.module.js.map
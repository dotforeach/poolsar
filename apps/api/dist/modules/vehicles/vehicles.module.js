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
var VehiclesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.VehiclesModule = exports.VehiclesController = exports.VehiclesService = exports.VerificarVehiculoDto = exports.UpdateVehiculoDto = exports.CreateVehiculoDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0 — Módulo Vehicles
// CRUD de vehículos del conductor. Validación de SOAT y revisión técnica.
// Un conductor puede tener varios vehículos, solo uno activo a la vez.
// =============================================================================
const common_1 = require("@nestjs/common");
const common_2 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const auth_guard_1 = require("../../common/guards/auth.guard");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
class CreateVehiculoDto {
}
exports.CreateVehiculoDto = CreateVehiculoDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "marca", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "modelo", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1990),
    (0, class_validator_1.Max)(2027),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], CreateVehiculoDto.prototype, "anio", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "color", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(20),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "placa", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(8),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], CreateVehiculoDto.prototype, "capacidadPasajeros", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "fotoFrenteUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "fotoInteriorUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "fotoLateralUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "soatNumero", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "soatVence", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "soatUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "revisionTecnicaVence", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateVehiculoDto.prototype, "revisionTecnicaUrl", void 0);
class UpdateVehiculoDto {
}
exports.UpdateVehiculoDto = UpdateVehiculoDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "color", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(20),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "placa", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(8),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], UpdateVehiculoDto.prototype, "capacidadPasajeros", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "fotoFrenteUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "fotoInteriorUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "fotoLateralUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "soatNumero", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "soatVence", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "soatUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "revisionTecnicaVence", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateVehiculoDto.prototype, "revisionTecnicaUrl", void 0);
class VerificarVehiculoDto {
}
exports.VerificarVehiculoDto = VerificarVehiculoDto;
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], VerificarVehiculoDto.prototype, "verificado", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], VerificarVehiculoDto.prototype, "notas", void 0);
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let VehiclesService = VehiclesService_1 = class VehiclesService {
    constructor(config) {
        this.config = config;
        this.logger = new common_2.Logger(VehiclesService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
    }
    async getMisVehiculos(conductorAuthId) {
        const conductorId = await this.getConductorId(conductorAuthId);
        const { data } = await this.supabase
            .from('vehiculos')
            .select('*')
            .eq('conductor_id', conductorId)
            .order('created_at', { ascending: false });
        return data ?? [];
    }
    async crear(conductorAuthId, dto) {
        const conductorId = await this.getConductorId(conductorAuthId);
        // Verificar que la placa no exista
        const { data: existing } = await this.supabase
            .from('vehiculos')
            .select('id')
            .eq('placa', dto.placa.toUpperCase())
            .single();
        if (existing)
            throw new common_1.BadRequestException('Ya existe un vehículo con esa placa.');
        const { data, error } = await this.supabase
            .from('vehiculos')
            .insert({
            conductor_id: conductorId,
            marca: dto.marca,
            modelo: dto.modelo,
            anio: dto.anio,
            color: dto.color,
            placa: dto.placa.toUpperCase(),
            capacidad_pasajeros: dto.capacidadPasajeros,
            foto_frente_url: dto.fotoFrenteUrl ?? null,
            foto_interior_url: dto.fotoInteriorUrl ?? null,
            foto_lateral_url: dto.fotoLateralUrl ?? null,
            soat_numero: dto.soatNumero ?? null,
            soat_vence: dto.soatVence ?? null,
            soat_url: dto.soatUrl ?? null,
            soat_estado: dto.soatUrl ? 'pendiente' : 'pendiente',
            revision_tecnica_vence: dto.revisionTecnicaVence ?? null,
            revision_tecnica_url: dto.revisionTecnicaUrl ?? null,
            revision_tecnica_estado: dto.revisionTecnicaUrl ? 'pendiente' : 'pendiente',
            activo: true,
            verificado: false,
        })
            .select()
            .single();
        if (error) {
            this.logger.error('Error creando vehículo:', error.message);
            throw new common_1.BadRequestException('Error al registrar el vehículo.');
        }
        return data;
    }
    async actualizar(conductorAuthId, vehiculoId, dto) {
        const conductorId = await this.getConductorId(conductorAuthId);
        const updates = {};
        if (dto.color)
            updates['color'] = dto.color;
        if (dto.placa)
            updates['placa'] = dto.placa.toUpperCase();
        if (dto.capacidadPasajeros)
            updates['capacidad_pasajeros'] = dto.capacidadPasajeros;
        if (dto.fotoFrenteUrl)
            updates['foto_frente_url'] = dto.fotoFrenteUrl;
        if (dto.fotoInteriorUrl)
            updates['foto_interior_url'] = dto.fotoInteriorUrl;
        if (dto.fotoLateralUrl)
            updates['foto_lateral_url'] = dto.fotoLateralUrl;
        if (dto.soatNumero)
            updates['soat_numero'] = dto.soatNumero;
        if (dto.soatVence)
            updates['soat_vence'] = dto.soatVence;
        if (dto.soatUrl) {
            updates['soat_url'] = dto.soatUrl;
            updates['soat_estado'] = 'pendiente'; // Requiere re-verificación
        }
        if (dto.revisionTecnicaVence)
            updates['revision_tecnica_vence'] = dto.revisionTecnicaVence;
        if (dto.revisionTecnicaUrl) {
            updates['revision_tecnica_url'] = dto.revisionTecnicaUrl;
            updates['revision_tecnica_estado'] = 'pendiente';
        }
        const { data, error } = await this.supabase
            .from('vehiculos')
            .update(updates)
            .eq('id', vehiculoId)
            .eq('conductor_id', conductorId)
            .select()
            .single();
        if (error)
            throw new common_1.NotFoundException('Vehículo no encontrado.');
        return data;
    }
    async toggleActivo(conductorAuthId, vehiculoId, activo) {
        const conductorId = await this.getConductorId(conductorAuthId);
        // Si se activa este vehículo, desactivar los demás
        if (activo) {
            await this.supabase
                .from('vehiculos')
                .update({ activo: false })
                .eq('conductor_id', conductorId)
                .neq('id', vehiculoId);
        }
        const { data, error } = await this.supabase
            .from('vehiculos')
            .update({ activo })
            .eq('id', vehiculoId)
            .eq('conductor_id', conductorId)
            .select()
            .single();
        if (error)
            throw new common_1.NotFoundException('Vehículo no encontrado.');
        return data;
    }
    // Verificación por moderador/admin
    async verificarVehiculo(moderadorAuthId, vehiculoId, dto) {
        const { data: moderador } = await this.supabase
            .from('users').select('id').eq('auth_id', moderadorAuthId).single();
        const { data, error } = await this.supabase
            .from('vehiculos')
            .update({
            verificado: dto.verificado,
            soat_estado: dto.verificado ? 'aprobado' : 'rechazado',
            revision_tecnica_estado: dto.verificado ? 'aprobado' : 'rechazado',
        })
            .eq('id', vehiculoId)
            .select()
            .single();
        if (error)
            throw new common_1.NotFoundException('Vehículo no encontrado.');
        // Audit log
        await this.supabase.from('audit_log').insert({
            usuario_id: moderador?.id,
            accion: dto.verificado ? 'vehiculo_verificado' : 'vehiculo_rechazado',
            tabla_afectada: 'vehiculos',
            registro_id: vehiculoId,
            datos_despues: { verificado: dto.verificado, notas: dto.notas },
        });
        return data;
    }
    // Obtener vehículos pendientes de verificación (moderador/admin)
    async getPendientesVerificacion() {
        const { data } = await this.supabase
            .from('vehiculos')
            .select(`
        *,
        conductores (
          id,
          users (full_name, email)
        )
      `)
            .eq('verificado', false)
            .order('created_at', { ascending: true });
        return data ?? [];
    }
    async getConductorId(authId) {
        const { data: user } = await this.supabase
            .from('users').select('id').eq('auth_id', authId).single();
        if (!user)
            throw new common_1.NotFoundException('Usuario no encontrado.');
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', user.id).single();
        if (!conductor)
            throw new common_1.NotFoundException('Perfil de conductor no encontrado.');
        return conductor.id;
    }
};
exports.VehiclesService = VehiclesService;
exports.VehiclesService = VehiclesService = VehiclesService_1 = __decorate([
    (0, common_2.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], VehiclesService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let VehiclesController = class VehiclesController {
    constructor(vehiclesService) {
        this.vehiclesService = vehiclesService;
    }
    getMisVehiculos(user) {
        return this.vehiclesService.getMisVehiculos(user.sub);
    }
    crear(user, dto) {
        return this.vehiclesService.crear(user.sub, dto);
    }
    actualizar(user, id, dto) {
        return this.vehiclesService.actualizar(user.sub, id, dto);
    }
    toggleActivo(user, id, body) {
        return this.vehiclesService.toggleActivo(user.sub, id, body.activo);
    }
    // Moderación
    pendientes() {
        return this.vehiclesService.getPendientesVerificacion();
    }
    verificar(user, id, dto) {
        return this.vehiclesService.verificarVehiculo(user.sub, id, dto);
    }
};
exports.VehiclesController = VehiclesController;
__decorate([
    (0, common_1.Get)(),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver mis vehículos' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "getMisVehiculos", null);
__decorate([
    (0, common_1.Post)(),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Registrar nuevo vehículo' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateVehiculoDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "crear", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, swagger_1.ApiOperation)({ summary: 'Actualizar datos del vehículo' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, UpdateVehiculoDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "actualizar", null);
__decorate([
    (0, common_1.Patch)(':id/activar'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, swagger_1.ApiOperation)({ summary: 'Activar/desactivar vehículo para rides' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "toggleActivo", null);
__decorate([
    (0, common_1.Get)('pendientes-verificacion'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver vehículos pendientes de verificación (moderador)' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "pendientes", null);
__decorate([
    (0, common_1.Patch)(':id/verificar'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Verificar o rechazar vehículo (moderador)' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, VerificarVehiculoDto]),
    __metadata("design:returntype", void 0)
], VehiclesController.prototype, "verificar", null);
exports.VehiclesController = VehiclesController = __decorate([
    (0, swagger_1.ApiTags)('Vehículos'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, common_1.Controller)('vehicles'),
    __metadata("design:paramtypes", [VehiclesService])
], VehiclesController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_3 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
let VehiclesModule = class VehiclesModule {
};
exports.VehiclesModule = VehiclesModule;
exports.VehiclesModule = VehiclesModule = __decorate([
    (0, common_3.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (c) => ({
                    secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
                }),
            }),
        ],
        controllers: [VehiclesController],
        providers: [VehiclesService],
        exports: [VehiclesService],
    })
], VehiclesModule);
//# sourceMappingURL=vehicles.module.js.map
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
var SosService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SosModule = exports.SosController = exports.SosService = exports.UpdateSosDto = exports.CreateSosRequestDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0 — Módulo SOS
// El más crítico del sistema. Botón de pánico para conductor y pasajero.
// Al activarse: notifica agentes de policía vía Supabase Realtime + SMS.
// =============================================================================
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const common_2 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const bull_1 = require("@nestjs/bull");
const bullmq_1 = require("bullmq");
const class_validator_1 = require("class-validator");
const auth_guard_1 = require("../../common/guards/auth.guard");
const sos_location_service_1 = require("./sos-location.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
// ---------------------------------------------------------------------------
// DTO
// ---------------------------------------------------------------------------
class CreateSosRequestDto {
}
exports.CreateSosRequestDto = CreateSosRequestDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateSosRequestDto.prototype, "rideId", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], CreateSosRequestDto.prototype, "lat", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], CreateSosRequestDto.prototype, "lng", void 0);
class UpdateSosDto {
}
exports.UpdateSosDto = UpdateSosDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateSosDto.prototype, "estado", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateSosDto.prototype, "notasAtencion", void 0);
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let SosService = SosService_1 = class SosService {
    constructor(config, sosQueue) {
        this.config = config;
        this.sosQueue = sosQueue;
        this.logger = new common_2.Logger(SosService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
    }
    /**
     * Activa una alerta SOS.
     * 1. Obtiene datos del usuario y ride (si aplica)
     * 2. Inserta en sos_alertas con datos denormalizados
     * 3. Encola notificaciones (SMS + push a agentes)
     * Supabase Realtime notifica al dashboard de policía automáticamente
     * por el INSERT en la tabla sos_alertas.
     */
    async activarSos(userId, userRole, dto) {
        // Obtener datos del usuario para denormalizar (userId = auth_id del JWT)
        const { data: user, error: userError } = await this.supabase
            .from('users')
            .select('id, full_name, phone, avatar_url')
            .eq('auth_id', userId)
            .single();
        if (userError || !user) {
            throw new Error('Usuario no encontrado al activar SOS.');
        }
        // Obtener datos del vehículo si hay un ride activo
        let vehiculoData = {};
        if (dto.rideId) {
            const { data: ride } = await this.supabase
                .from('rides')
                .select(`
          vehiculos (
            placa, marca, modelo, color
          )
        `)
                .eq('id', dto.rideId)
                .single();
            if (ride?.vehiculos) {
                const v = ride.vehiculos;
                vehiculoData = {
                    vehiculoPlaca: v['placa'],
                    vehiculoMarca: v['marca'],
                    vehiculoModelo: v['modelo'],
                    vehiculoColor: v['color'],
                };
            }
        }
        // Insertar la alerta SOS
        const { data: alerta, error } = await this.supabase
            .from('sos_alertas')
            .insert({
            activado_por: user.id, // FK a public.users.id (no auth_id)
            activado_por_rol: userRole,
            ride_id: dto.rideId ?? null,
            lat: dto.lat,
            lng: dto.lng,
            afectado_nombre: user.full_name,
            afectado_telefono: user.phone,
            afectado_foto_url: user.avatar_url,
            vehiculo_placa: vehiculoData.vehiculoPlaca ?? null,
            vehiculo_marca: vehiculoData.vehiculoMarca ?? null,
            vehiculo_modelo: vehiculoData.vehiculoModelo ?? null,
            vehiculo_color: vehiculoData.vehiculoColor ?? null,
            prioridad: 'alta',
            estado: 'activo',
        })
            .select()
            .single();
        if (error) {
            this.logger.error('Error insertando SOS:', error.message);
            throw new Error('No se pudo crear la alerta SOS.');
        }
        // Encolar notificaciones asíncronas (SMS al contacto + push a agentes)
        // Usamos user.id (public.users.id) para que el processor pueda buscar contactos de emergencia
        await this.sosQueue.add('notify-sos', {
            sosId: alerta.id,
            userId: user.id, // public.users.id — NO auth_id
            lat: dto.lat,
            lng: dto.lng,
            nombreAfectado: user.full_name,
            telefono: user.phone,
        }, {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            priority: 1,
        });
        this.logger.warn(`SOS ACTIVADO — ID: ${alerta.id} por usuario: ${userId}`);
        return alerta;
    }
    async actualizarSos(sosId, agenteAuthId, dto) {
        // Convertir auth_id → public.users.id para FK atendido_por
        const { data: agenteUser } = await this.supabase
            .from('users').select('id').eq('auth_id', agenteAuthId).single();
        const { data: agentePolicia } = await this.supabase
            .from('agentes_policia').select('id').eq('user_id', agenteUser?.id).single();
        const { data, error } = await this.supabase
            .from('sos_alertas')
            .update({
            estado: dto.estado,
            notas_atencion: dto.notasAtencion,
            atendido_por: agentePolicia?.id ?? null,
            atendido_en: new Date().toISOString(),
            cerrado_en: ['atendido', 'falsa_alarma', 'cerrado'].includes(dto.estado)
                ? new Date().toISOString()
                : null,
        })
            .eq('id', sosId)
            .select()
            .single();
        if (error)
            throw new Error('Error actualizando SOS.');
        return data;
    }
    async getSosActivos() {
        const { data, error } = await this.supabase
            .from('sos_alertas')
            .select('*')
            .eq('estado', 'activo')
            .order('activado_en', { ascending: false });
        if (error)
            throw new Error('Error obteniendo SOSs activos.');
        return (data ?? []);
    }
};
exports.SosService = SosService;
exports.SosService = SosService = SosService_1 = __decorate([
    (0, common_2.Injectable)(),
    __param(1, (0, bull_1.InjectQueue)('sos-notifications')),
    __metadata("design:paramtypes", [config_1.ConfigService,
        bullmq_1.Queue])
], SosService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let SosController = class SosController {
    constructor(sosService, locationService) {
        this.sosService = sosService;
        this.locationService = locationService;
    }
    async activar(user, dto) {
        return this.sosService.activarSos(user.sub, user.user_role, dto);
    }
    async getActivos() {
        return this.sosService.getSosActivos();
    }
    async actualizar(id, user, dto) {
        return this.sosService.actualizarSos(id, user.sub, dto);
    }
    async actualizarUbicacion(user, body) {
        await this.locationService.actualizarUbicacionSos(user.sub, body);
    }
};
exports.SosController = SosController;
__decorate([
    (0, common_1.Post)(),
    (0, auth_guard_1.RequireRoles)('conductor', 'pasajero'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Activar botón de pánico SOS' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateSosRequestDto]),
    __metadata("design:returntype", Promise)
], SosController.prototype, "activar", null);
__decorate([
    (0, common_1.Get)('activos'),
    (0, auth_guard_1.RequireRoles)('agente_policia', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver todos los SOSs activos (dashboard policía)' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], SosController.prototype, "getActivos", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, auth_guard_1.RequireRoles)('agente_policia', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Actualizar estado de un SOS (agente de policía)' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, UpdateSosDto]),
    __metadata("design:returntype", Promise)
], SosController.prototype, "actualizar", null);
__decorate([
    (0, common_1.Post)('ubicacion'),
    (0, auth_guard_1.RequireRoles)('conductor', 'pasajero'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    (0, swagger_1.ApiOperation)({ summary: 'Actualizar ubicación GPS durante SOS activo' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], SosController.prototype, "actualizarUbicacion", null);
exports.SosController = SosController = __decorate([
    (0, swagger_1.ApiTags)('SOS'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, common_1.Controller)('sos'),
    __metadata("design:paramtypes", [SosService,
        sos_location_service_1.LocationService])
], SosController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_3 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const bull_2 = require("@nestjs/bull");
let SosModule = class SosModule {
};
exports.SosModule = SosModule;
exports.SosModule = SosModule = __decorate([
    (0, common_3.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (config) => ({
                    secret: config.getOrThrow('SUPABASE_JWT_SECRET'),
                }),
            }),
            bull_2.BullModule.registerQueue({ name: 'sos-notifications' }),
        ],
        controllers: [SosController],
        providers: [SosService, sos_location_service_1.LocationService],
        exports: [SosService, sos_location_service_1.LocationService],
    })
], SosModule);
//# sourceMappingURL=sos.module.js.map
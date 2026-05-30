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
var CalificacionesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CalificacionesModule = exports.CalificacionesController = exports.CalificacionesService = exports.CrearCalificacionDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.2.0 — Módulo Calificaciones
// Post-ride ratings bidireccionales: conductor ↔ pasajero.
// apps/api/src/modules/calificaciones/calificaciones.module.ts
// =============================================================================
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const auth_guard_1 = require("../../common/guards/auth.guard");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const jwt_1 = require("@nestjs/jwt");
// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
class CrearCalificacionDto {
}
exports.CrearCalificacionDto = CrearCalificacionDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearCalificacionDto.prototype, "rideId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearCalificacionDto.prototype, "evaluadoId", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(5),
    __metadata("design:type", Number)
], CrearCalificacionDto.prototype, "puntuacion", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearCalificacionDto.prototype, "comentario", void 0);
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let CalificacionesService = CalificacionesService_1 = class CalificacionesService {
    constructor(config) {
        this.config = config;
        this.logger = new common_1.Logger(CalificacionesService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
    }
    // ---------------------------------------------------------------------------
    // Crear calificación post-ride
    // ---------------------------------------------------------------------------
    async crear(evaluadorAuthId, dto) {
        // Obtener public.users.id del evaluador
        const { data: evaluador } = await this.supabase
            .from('users').select('id, role').eq('auth_id', evaluadorAuthId).single();
        if (!evaluador)
            throw new common_1.NotFoundException('Usuario no encontrado.');
        // Verificar que el ride está completado
        const { data: ride } = await this.supabase
            .from('rides').select('id, estado, conductor_id').eq('id', dto.rideId).single();
        if (!ride)
            throw new common_1.NotFoundException('Ride no encontrado.');
        if (ride.estado !== 'completado') {
            throw new common_1.BadRequestException('Solo puedes calificar rides completados.');
        }
        // Verificar que el evaluador participó en el ride
        const participoComoCondutor = await this.verificarConductor(evaluador.id, ride.conductor_id);
        const participoComoPasajero = await this.verificarPasajero(evaluador.id, dto.rideId);
        if (!participoComoCondutor && !participoComoPasajero) {
            throw new common_1.BadRequestException('No participaste en este ride.');
        }
        // Verificar que no calificó ya a esta persona en este ride
        const { data: existe } = await this.supabase
            .from('calificaciones')
            .select('id')
            .eq('ride_id', dto.rideId)
            .eq('evaluador_id', evaluador.id)
            .eq('evaluado_id', dto.evaluadoId)
            .single();
        if (existe)
            throw new common_1.BadRequestException('Ya calificaste a esta persona en este ride.');
        // Insertar calificación
        const { data, error } = await this.supabase
            .from('calificaciones')
            .insert({
            ride_id: dto.rideId,
            evaluador_id: evaluador.id,
            evaluado_id: dto.evaluadoId,
            puntuacion: dto.puntuacion,
            comentario: dto.comentario ?? null,
            tipo: 'post_ride',
        })
            .select()
            .single();
        if (error)
            throw new common_1.BadRequestException('Error guardando calificación.');
        this.logger.log(`Calificación: ${evaluador.id} → ${dto.evaluadoId} | ${dto.puntuacion}★ en ride ${dto.rideId}`);
        // Notificar al evaluado
        const ntfyUrl = this.config.get('NTFY_URL');
        if (ntfyUrl) {
            const topic = `poolsar-${dto.evaluadoId.replace(/-/g, '')}`;
            const estrellas = '★'.repeat(dto.puntuacion) + '☆'.repeat(5 - dto.puntuacion);
            await fetch(`${ntfyUrl}/${topic}`, {
                method: 'POST',
                headers: {
                    'Title': `Nueva calificación ${estrellas}`,
                    'Content-Type': 'text/plain',
                    'Priority': 'default',
                },
                body: dto.comentario
                    ? `Recibiste ${dto.puntuacion} estrellas: "${dto.comentario}"`
                    : `Recibiste ${dto.puntuacion} estrellas en tu último ride.`,
            }).catch(() => { });
        }
        return data;
    }
    // ---------------------------------------------------------------------------
    // Calificaciones pendientes del usuario
    // ---------------------------------------------------------------------------
    async getPendientes(authId) {
        const { data: user } = await this.supabase
            .from('users').select('id, role').eq('auth_id', authId).single();
        if (!user)
            throw new common_1.NotFoundException('Usuario no encontrado.');
        // Obtener rides completados en los últimos 7 días donde el usuario participó
        // y aún no calificó a la otra parte
        const { data } = await this.supabase
            .from('calificaciones_pendientes')
            .select('*')
            .or(user.role === 'conductor'
            ? `conductor_user_id.eq.${user.id}`
            : `pasajero_user_id.eq.${user.id}`);
        // Filtrar solo los que no han calificado aún
        return (data ?? []).filter((row) => {
            if (user.role === 'conductor')
                return !row['conductor_califico'];
            return !row['pasajero_califico'];
        });
    }
    // ---------------------------------------------------------------------------
    // Calificaciones recibidas por un usuario (perfil público)
    // ---------------------------------------------------------------------------
    async getRecibidas(userId, limit = 10) {
        const { data } = await this.supabase
            .from('calificaciones')
            .select(`
        id, puntuacion, comentario, created_at,
        evaluador:users!evaluador_id (full_name, avatar_url),
        ride:rides!ride_id (origen_nombre, destino_nombre, hora_salida)
      `)
            .eq('evaluado_id', userId)
            .eq('tipo', 'post_ride')
            .order('created_at', { ascending: false })
            .limit(limit);
        return data ?? [];
    }
    // ---------------------------------------------------------------------------
    // Helpers privados
    // ---------------------------------------------------------------------------
    async verificarConductor(userId, conductorId) {
        const { data } = await this.supabase
            .from('conductores').select('id').eq('id', conductorId).eq('user_id', userId).single();
        return !!data;
    }
    async verificarPasajero(userId, rideId) {
        const restUrl = this.config.getOrThrow('SUPABASE_REST_URL');
        const serviceKey = this.config.getOrThrow('SERVICE_ROLE_KEY');
        // Primero obtener el pasajero_id del usuario
        const pasajeroRes = await fetch(`${restUrl}/pasajeros?user_id=eq.${userId}&select=id`, { headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey } });
        const pasajeros = pasajeroRes.ok ? await pasajeroRes.json() : [];
        if (!pasajeros.length)
            return false;
        const pasajeroId = pasajeros[0].id;
        // Luego verificar si participó en el ride
        const rideRes = await fetch(`${restUrl}/ride_pasajeros?ride_id=eq.${rideId}&pasajero_id=eq.${pasajeroId}&abordado=eq.true&select=id`, { headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey } });
        const rows = rideRes.ok ? await rideRes.json() : [];
        return rows.length > 0;
    }
};
exports.CalificacionesService = CalificacionesService;
exports.CalificacionesService = CalificacionesService = CalificacionesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], CalificacionesService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let CalificacionesController = class CalificacionesController {
    constructor(service) {
        this.service = service;
    }
    crear(user, dto) {
        return this.service.crear(user.sub, dto);
    }
    pendientes(user) {
        return this.service.getPendientes(user.sub);
    }
    recibidas(userId) {
        return this.service.getRecibidas(userId);
    }
};
exports.CalificacionesController = CalificacionesController;
__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Calificar a conductor o pasajero post-ride' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CrearCalificacionDto]),
    __metadata("design:returntype", void 0)
], CalificacionesController.prototype, "crear", null);
__decorate([
    (0, common_1.Get)('pendientes'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver rides completados pendientes de calificar' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CalificacionesController.prototype, "pendientes", null);
__decorate([
    (0, common_1.Get)('usuario/:userId'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver calificaciones recibidas por un usuario (perfil público)' }),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], CalificacionesController.prototype, "recibidas", null);
exports.CalificacionesController = CalificacionesController = __decorate([
    (0, swagger_1.ApiTags)('Calificaciones'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, common_1.Controller)('calificaciones'),
    __metadata("design:paramtypes", [CalificacionesService])
], CalificacionesController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
let CalificacionesModule = class CalificacionesModule {
};
exports.CalificacionesModule = CalificacionesModule;
exports.CalificacionesModule = CalificacionesModule = __decorate([
    (0, common_1.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (c) => ({
                    secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
                }),
            }),
        ],
        controllers: [CalificacionesController],
        providers: [CalificacionesService],
        exports: [CalificacionesService],
    })
], CalificacionesModule);
//# sourceMappingURL=calificaciones.module.js.map
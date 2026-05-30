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
var RidesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RidesModule = exports.RidesController = exports.RidesService = exports.RequestRideDto = exports.UpdateRideStatusDto = exports.SearchRidesQueryDto = exports.CreateRideRequestDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0  Módulo Rides
// Crear, buscar y gestionar viajes. Búsqueda por proximidad con PostGIS.
// Desembarco automático de rides al contador de suscripción via trigger SQL.
// =============================================================================
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const auth_guard_1 = require("../../common/guards/auth.guard");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const notifications_module_1 = require("../notifications/notifications.module");
// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
class CreateRideRequestDto {
}
exports.CreateRideRequestDto = CreateRideRequestDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateRideRequestDto.prototype, "vehiculoId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateRideRequestDto.prototype, "origenNombre", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateRideRequestDto.prototype, "origenDireccion", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], CreateRideRequestDto.prototype, "origenLat", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], CreateRideRequestDto.prototype, "origenLng", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateRideRequestDto.prototype, "destinoNombre", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateRideRequestDto.prototype, "destinoDireccion", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], CreateRideRequestDto.prototype, "destinoLat", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], CreateRideRequestDto.prototype, "destinoLng", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(8),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], CreateRideRequestDto.prototype, "asientosDisponibles", void 0);
__decorate([
    (0, class_validator_1.IsISO8601)(),
    __metadata("design:type", String)
], CreateRideRequestDto.prototype, "horaSalida", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], CreateRideRequestDto.prototype, "precioSugerido", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateRideRequestDto.prototype, "notas", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateRideRequestDto.prototype, "permiteEquipaje", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateRideRequestDto.prototype, "soloMujeres", void 0);
class SearchRidesQueryDto {
}
exports.SearchRidesQueryDto = SearchRidesQueryDto;
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], SearchRidesQueryDto.prototype, "origenLat", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], SearchRidesQueryDto.prototype, "origenLng", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], SearchRidesQueryDto.prototype, "destinoLat", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], SearchRidesQueryDto.prototype, "destinoLng", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.5),
    (0, class_validator_1.Max)(20),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], SearchRidesQueryDto.prototype, "radiusKm", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsISO8601)(),
    __metadata("design:type", String)
], SearchRidesQueryDto.prototype, "fecha", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], SearchRidesQueryDto.prototype, "asientos", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], SearchRidesQueryDto.prototype, "soloMujeres", void 0);
class UpdateRideStatusDto {
}
exports.UpdateRideStatusDto = UpdateRideStatusDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateRideStatusDto.prototype, "estado", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateRideStatusDto.prototype, "motivoCancelacion", void 0);
class RequestRideDto {
}
exports.RequestRideDto = RequestRideDto;
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(4),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], RequestRideDto.prototype, "asientos", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RequestRideDto.prototype, "mensaje", void 0);
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let RidesService = RidesService_1 = class RidesService {
    constructor(config, notifications) {
        this.config = config;
        this.notifications = notifications;
        this.logger = new common_1.Logger(RidesService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
    }
    /**
     * Resuelve el UUID interno de public.users a partir del auth_id del JWT.
     * auth_id (JWT sub)  public.users.id
     */
    async getPublicUserId(authId) {
        const { data, error } = await this.supabase
            .from('users')
            .select('id')
            .eq('auth_id', authId)
            .single();
        if (error || !data)
            throw new common_1.NotFoundException('Usuario no encontrado.');
        return data.id;
    }
    /**
     * Crear un ride nuevo.
     * Valida que el conductor tenga suscripción activa y vehículo verificado.
     */
    async crear(conductorAuthId, dto) {
        // Paso 1: auth_id  public.users.id  conductores.user_id
        const publicUserId = await this.getPublicUserId(conductorAuthId);
        const { data: conductor, error: cError } = await this.supabase
            .from('conductores')
            .select('id')
            .eq('user_id', publicUserId)
            .single();
        if (cError || !conductor) {
            throw new common_1.NotFoundException('Perfil de conductor no encontrado.');
        }
        // Validar que el vehículo pertenezca al conductor y esté verificado
        const { data: vehiculo, error: vError } = await this.supabase
            .from('vehiculos')
            .select('id, verificado, activo, soat_estado, revision_tecnica_estado, soat_vence, revision_tecnica_vence')
            .eq('id', dto.vehiculoId)
            .eq('conductor_id', conductor.id)
            .single();
        if (vError || !vehiculo) {
            throw new common_1.NotFoundException('Vehículo no encontrado o no pertenece a este conductor.');
        }
        if (!vehiculo.verificado || !vehiculo.activo) {
            throw new common_1.NotFoundException('El vehículo no está verificado o activo.');
        }
        const hoy = new Date().toISOString().split('T')[0];
        if (vehiculo.soat_vence && vehiculo.soat_vence < hoy) {
            throw new common_1.NotFoundException('El SOAT del vehículo está vencido.');
        }
        if (vehiculo.revision_tecnica_vence && vehiculo.revision_tecnica_vence < hoy) {
            throw new common_1.NotFoundException('La revisión técnica del vehículo está vencida.');
        }
        // Validar suscripción activa con rides disponibles
        const { data: suscripcion, error: sError } = await this.supabase
            .from('suscripciones')
            .select('id, rides_disponibles')
            .eq('conductor_id', conductor.id)
            .eq('estado', 'activa')
            .gte('periodo_fin', hoy)
            .gt('rides_disponibles', 0)
            .single();
        if (sError || !suscripcion) {
            throw new common_1.NotFoundException('No tienes suscripción activa o rides disponibles este mes.');
        }
        // Insertar el ride  la geometría PostGIS se genera en la DB
        const { data: ride, error: rError } = await this.supabase
            .from('rides')
            .insert({
            conductor_id: conductor.id,
            vehiculo_id: dto.vehiculoId,
            suscripcion_id: suscripcion.id,
            origen_nombre: dto.origenNombre,
            origen_direccion: dto.origenDireccion,
            origen_lat: dto.origenLat,
            origen_lng: dto.origenLng,
            // PostGIS: generar el punto geográfico
            origen_geom: `SRID=4326;POINT(${dto.origenLng} ${dto.origenLat})`,
            destino_nombre: dto.destinoNombre,
            destino_direccion: dto.destinoDireccion,
            destino_lat: dto.destinoLat,
            destino_lng: dto.destinoLng,
            destino_geom: `SRID=4326;POINT(${dto.destinoLng} ${dto.destinoLat})`,
            asientos_disponibles: dto.asientosDisponibles,
            hora_salida: dto.horaSalida,
            precio_sugerido: dto.precioSugerido ?? null,
            notas: dto.notas ?? null,
            permite_equipaje: dto.permiteEquipaje ?? false,
            solo_mujeres: dto.soloMujeres ?? false,
        })
            .select()
            .single();
        if (rError) {
            this.logger.error('Error creando ride:', rError.message);
            throw new common_1.NotFoundException('Error al crear el ride.');
        }
        return ride;
    }
    /**
     * Buscar rides disponibles por proximidad al origen.
     * Usa ST_DWithin de PostGIS para filtrar por radio en km.
     */
    async buscar(dto) {
        const radiusMetros = (dto.radiusKm ?? 2) * 1000;
        // Llamar a función RPC de Supabase que ejecuta la query PostGIS
        const { data, error } = await this.supabase.rpc('buscar_rides_cercanos', {
            p_origen_lat: dto.origenLat,
            p_origen_lng: dto.origenLng,
            p_radio_metros: radiusMetros,
            p_fecha: dto.fecha ?? null,
            p_asientos: dto.asientos ?? 1,
            p_solo_mujeres: dto.soloMujeres ?? false,
        });
        if (error) {
            this.logger.error('Error buscando rides:', error.message);
            return [];
        }
        return (data ?? []);
    }
    /**
     * Actualizar el estado de un ride.
     * El trigger fn_descontar_ride_suscripcion se activa en la DB
     * cuando el estado cambia a 'en_camino_pasajero'.
     */
    async actualizarEstado(rideId, conductorAuthId, dto) {
        const publicUserId = await this.getPublicUserId(conductorAuthId);
        const { data: conductor } = await this.supabase
            .from('conductores')
            .select('id')
            .eq('user_id', publicUserId)
            .single();
        if (!conductor)
            throw new common_1.NotFoundException('Conductor no encontrado.');
        const updateData = { estado: dto.estado };
        if (dto.estado === 'en_curso')
            updateData['iniciado_en'] = new Date().toISOString();
        if (dto.estado === 'completado')
            updateData['completado_en'] = new Date().toISOString();
        if (dto.estado.startsWith('cancelado')) {
            updateData['cancelado_en'] = new Date().toISOString();
            updateData['motivo_cancelacion'] = dto.motivoCancelacion ?? null;
        }
        const { data, error } = await this.supabase
            .from('rides')
            .update(updateData)
            .eq('id', rideId)
            .eq('conductor_id', conductor.id)
            .select()
            .single();
        if (error)
            throw new common_1.NotFoundException('No se pudo actualizar el ride.');
        return data;
    }
    /**
     * Pasajero solicita unirse a un ride.
     */
    async solicitarRide(rideId, pasajeroAuthId, dto) {
        const publicUserId = await this.getPublicUserId(pasajeroAuthId);
        const { data: pasajero } = await this.supabase
            .from('pasajeros')
            .select('id')
            .eq('user_id', publicUserId)
            .single();
        if (!pasajero)
            throw new common_1.NotFoundException('Perfil de pasajero no encontrado.');
        const { data, error } = await this.supabase
            .from('ride_solicitudes')
            .insert({
            ride_id: rideId,
            pasajero_id: pasajero.id,
            asientos: dto.asientos,
            mensaje: dto.mensaje ?? null,
        })
            .select()
            .single();
        if (error) {
            if (error.code === '23505')
                throw new common_1.NotFoundException('Ya tienes una solicitud para este ride.');
            throw new common_1.NotFoundException('Error al solicitar el ride.');
        }
        // Notificar al conductor  fire and forget, no bloquea la respuesta
        this.notificarSolicitud(rideId, pasajero.id).catch(() => { });
        return data;
    }
    async notificarSolicitud(rideId, pasajeroId) {
        // Query separada para obtener el conductor_id del ride
        const { data: ride } = await this.supabase
            .from('rides')
            .select('origen_nombre, destino_nombre, conductor_id')
            .eq('id', rideId)
            .single();
        if (!ride?.conductor_id)
            return;
        // Query separada para obtener el user_id del conductor
        const { data: conductor } = await this.supabase
            .from('conductores')
            .select('user_id')
            .eq('id', ride.conductor_id)
            .single();
        if (!conductor?.user_id)
            return;
        // Query separada para obtener el nombre del pasajero
        const { data: pas } = await this.supabase
            .from('pasajeros')
            .select('user_id')
            .eq('id', pasajeroId)
            .single();
        let pasNombre = 'Un pasajero';
        if (pas?.user_id) {
            const { data: pasUser } = await this.supabase
                .from('users').select('full_name').eq('id', pas.user_id).single();
            pasNombre = pasUser?.full_name ?? 'Un pasajero';
        }
        await this.notifications.enviarPush(conductor.user_id, 'Nueva solicitud de ride', `${pasNombre} quiere unirse: ${ride.origen_nombre}  ${ride.destino_nombre}`, { tipo: 'ride_solicitud', ride_id: rideId });
    }
    async getSolicitudes(rideId, conductorAuthId) {
        const publicUserId = await this.getPublicUserId(conductorAuthId);
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', publicUserId).single();
        if (!conductor)
            throw new common_1.NotFoundException('Conductor no encontrado.');
        const { data } = await this.supabase
            .from('ride_solicitudes')
            .select(`
        id, asientos, estado, mensaje, created_at,
        pasajero:pasajeros (
          id,
          users (id, full_name, avatar_url, phone)
        )
      `)
            .eq('ride_id', rideId)
            .order('created_at', { ascending: true });
        return data ?? [];
    }
    async responderSolicitud(solicitudId, conductorAuthId, estado) {
        const publicUserId = await this.getPublicUserId(conductorAuthId);
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', publicUserId).single();
        const { data: solicitud } = await this.supabase
            .from('ride_solicitudes')
            .select('id, ride_id, pasajero_id, asientos, rides(conductor_id)')
            .eq('id', solicitudId)
            .single();
        if (!solicitud || solicitud.rides?.['conductor_id'] !== conductor?.id) {
            throw new common_1.NotFoundException('Solicitud no encontrada.');
        }
        const { data, error } = await this.supabase
            .from('ride_solicitudes')
            .update({ estado, respondido_en: new Date().toISOString() })
            .eq('id', solicitudId)
            .select()
            .single();
        if (error)
            throw new common_1.NotFoundException('Error actualizando solicitud.');
        if (estado === 'aceptada') {
            await this.supabase.from('ride_pasajeros').insert({
                ride_id: solicitud.ride_id,
                pasajero_id: solicitud.pasajero_id,
                solicitud_id: solicitudId,
                asientos: solicitud.asientos,
            });
            // Incrementar asientos ocupados
            await this.supabase.rpc('incrementar_asientos_ocupados', {
                p_ride_id: solicitud.ride_id,
                p_asientos: solicitud.asientos,
            });
        }
        // Notificar al pasajero
        const { data: pasajeroUser } = await this.supabase
            .from('pasajeros').select('user_id').eq('id', solicitud.pasajero_id).single();
        if (pasajeroUser?.user_id) {
            const titulo = estado === 'aceptada' ? 'Solicitud aceptada' : 'Solicitud no disponible';
            const cuerpo = estado === 'aceptada' ? 'El conductor acepto tu solicitud.' : 'El conductor no pudo aceptar tu solicitud.';
            await this.notifications.enviarPush(pasajeroUser.user_id, titulo, cuerpo, { tipo: 'ride_aceptado', ride_id: solicitud.ride_id, estado });
        }
        return data;
    }
    async confirmarPin(rideId, pasajeroAuthId, pin) {
        const { data: ride } = await this.supabase
            .from('rides')
            .select('pin_verificacion, estado')
            .eq('id', rideId)
            .single();
        if (!ride)
            throw new common_1.NotFoundException('Ride no encontrado.');
        if (ride.pin_verificacion !== pin)
            throw new common_1.BadRequestException('PIN incorrecto.');
        // Convertir auth_id (JWT sub)  public.users.id  pasajeros.id
        const publicUserId = await this.getPublicUserId(pasajeroAuthId);
        const { data: pasajero } = await this.supabase
            .from('pasajeros').select('id').eq('user_id', publicUserId).single();
        if (!pasajero)
            throw new common_1.NotFoundException('Perfil de pasajero no encontrado.');
        await this.supabase
            .from('ride_pasajeros')
            .update({ abordado: true, abordado_en: new Date().toISOString() })
            .eq('ride_id', rideId)
            .eq('pasajero_id', pasajero.id);
        return { message: 'Abordaje confirmado exitosamente.' };
    }
    async getRide(rideId) {
        const { data, error } = await this.supabase
            .from('rides')
            .select(`
        *,
        conductor:conductores (
          id, rating_promedio, driving_score,
          users (full_name, avatar_url, phone)
        ),
        vehiculo:vehiculos (
          id, marca, modelo, anio, color, placa, capacidad_pasajeros,
          foto_frente_url
        )
      `)
            .eq('id', rideId)
            .single();
        if (error || !data)
            throw new common_1.NotFoundException('Ride no encontrado.');
        // Aplanar campos del conductor y vehículo para la respuesta
        const conductor = data.conductor;
        const vehiculo = data.vehiculo;
        const condUser = conductor?.['users'];
        return {
            ...data,
            conductor_nombre: condUser?.['full_name'] ?? null,
            conductor_rating: conductor?.['rating_promedio'] ?? null,
            conductor_score: conductor?.['driving_score'] ?? null,
            conductor_telefono: condUser?.['phone'] ?? null,
            conductor_foto_url: condUser?.['avatar_url'] ?? null,
            vehiculo_placa: vehiculo?.['placa'] ?? null,
            vehiculo_marca: vehiculo?.['marca'] ?? null,
            vehiculo_modelo: vehiculo?.['modelo'] ?? null,
            vehiculo_color: vehiculo?.['color'] ?? null,
        };
    }
    async getMisRides(authId, role) {
        // authId = JWT sub (auth.users UUID)  convertir a public.users.id
        const publicUserId = await this.getPublicUserId(authId);
        if (role === 'conductor') {
            const { data: conductor } = await this.supabase
                .from('conductores').select('id').eq('user_id', publicUserId).single();
            if (!conductor)
                return [];
            const { data } = await this.supabase
                .from('rides')
                .select('*')
                .eq('conductor_id', conductor.id)
                .order('hora_salida', { ascending: false })
                .limit(20);
            return (data ?? []);
        }
        // Pasajero  rides en los que está inscrito
        const { data: pasajero } = await this.supabase
            .from('pasajeros').select('id').eq('user_id', publicUserId).single();
        if (!pasajero)
            return [];
        const { data } = await this.supabase
            .from('ride_pasajeros')
            .select('rides(*)')
            .eq('pasajero_id', pasajero.id)
            .order('created_at', { ascending: false })
            .limit(20);
        return ((data ?? []).map((rp) => rp['rides']));
    }
};
exports.RidesService = RidesService;
exports.RidesService = RidesService = RidesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)((0, common_1.forwardRef)(() => notifications_module_1.NotificationsService))),
    __metadata("design:paramtypes", [config_1.ConfigService,
        notifications_module_1.NotificationsService])
], RidesService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let RidesController = class RidesController {
    constructor(ridesService) {
        this.ridesService = ridesService;
    }
    crear(user, dto) {
        return this.ridesService.crear(user.sub, dto);
    }
    buscar(query) {
        return this.ridesService.buscar(query);
    }
    misSolicitudes(user) {
        return this.ridesService.getMisRides(user.sub, user.user_role);
    }
    getRide(id) {
        return this.ridesService.getRide(id);
    }
    actualizarEstado(id, user, dto) {
        return this.ridesService.actualizarEstado(id, user.sub, dto);
    }
    solicitar(id, user, dto) {
        return this.ridesService.solicitarRide(id, user.sub, dto);
    }
    getSolicitudes(id, user) {
        return this.ridesService.getSolicitudes(id, user.sub);
    }
    responderSolicitud(id, user, body) {
        return this.ridesService.responderSolicitud(id, user.sub, body.estado);
    }
    confirmarPin(id, user, body) {
        return this.ridesService.confirmarPin(id, user.sub, body.pin);
    }
};
exports.RidesController = RidesController;
__decorate([
    (0, common_1.Post)(),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Publicar un nuevo ride' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CreateRideRequestDto]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "crear", null);
__decorate([
    (0, common_1.Get)('buscar'),
    (0, auth_guard_1.RequireRoles)('pasajero'),
    (0, swagger_1.ApiOperation)({ summary: 'Buscar rides por proximidad (PostGIS)' }),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [SearchRidesQueryDto]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "buscar", null);
__decorate([
    (0, common_1.Get)('mis-rides'),
    (0, auth_guard_1.RequireRoles)('conductor', 'pasajero'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver mis rides (conductor o pasajero)' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "misSolicitudes", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver detalle de un ride por ID' }),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "getRide", null);
__decorate([
    (0, common_1.Patch)(':id/estado'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, swagger_1.ApiOperation)({ summary: 'Actualizar estado del ride (conductor)' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, UpdateRideStatusDto]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "actualizarEstado", null);
__decorate([
    (0, common_1.Post)(':id/solicitar'),
    (0, auth_guard_1.RequireRoles)('pasajero'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Solicitar unirse a un ride' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, RequestRideDto]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "solicitar", null);
__decorate([
    (0, common_1.Get)(':id/solicitudes'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver solicitudes de pasajeros de un ride' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "getSolicitudes", null);
__decorate([
    (0, common_1.Patch)('solicitudes/:id'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, swagger_1.ApiOperation)({ summary: 'Aceptar o rechazar solicitud de pasajero' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "responderSolicitud", null);
__decorate([
    (0, common_1.Post)(':id/confirmar-pin'),
    (0, auth_guard_1.RequireRoles)('pasajero'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Confirmar PIN de abordaje (pasajero)' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "confirmarPin", null);
exports.RidesController = RidesController = __decorate([
    (0, swagger_1.ApiTags)('Rides'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, common_1.Controller)('rides'),
    __metadata("design:paramtypes", [RidesService])
], RidesController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_2 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const notifications_module_2 = require("../notifications/notifications.module");
let RidesModule = class RidesModule {
};
exports.RidesModule = RidesModule;
exports.RidesModule = RidesModule = __decorate([
    (0, common_2.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (c) => ({
                    secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
                }),
            }),
            (0, common_1.forwardRef)(() => notifications_module_2.NotificationsModule),
        ],
        controllers: [RidesController],
        providers: [RidesService],
        exports: [RidesService],
    })
], RidesModule);
//# sourceMappingURL=rides.module.js.map
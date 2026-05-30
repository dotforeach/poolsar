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
var LocationService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocationService = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0 — Endpoint de actualización de ubicación GPS en tiempo real
// POST /api/v1/sos/ubicacion — conductor envía su posición durante SOS activo
// POST /api/v1/rides/ubicacion — conductor envía posición durante ride activo
// Se agrega al SosController y RidesController existentes.
// apps/api/src/modules/sos/sos-location.service.ts
// =============================================================================
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
let LocationService = LocationService_1 = class LocationService {
    constructor(config) {
        this.config = config;
        this.logger = new common_1.Logger(LocationService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
    }
    /**
     * Actualiza ubicación del conductor durante un ride activo.
     * Inserta en ubicaciones_tiempo_real (Supabase Realtime lo transmite al pasajero).
     */
    async actualizarUbicacionRide(conductorAuthId, payload) {
        const { data: user } = await this.supabase
            .from('users').select('id').eq('auth_id', conductorAuthId).single();
        if (!user || !payload.rideId)
            return;
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', user.id).single();
        if (!conductor)
            return;
        await this.supabase.from('ubicaciones_tiempo_real').insert({
            ride_id: payload.rideId,
            conductor_id: conductor.id,
            lat: payload.lat,
            lng: payload.lng,
            velocidad_kmh: payload.velocidadKmh ?? null,
        });
    }
    /**
     * Actualiza ubicación durante un SOS activo.
     * Inserta en sos_ubicaciones para historial del agente.
     */
    async actualizarUbicacionSos(userId, payload) {
        if (!payload.sosId)
            return;
        await this.supabase.from('sos_ubicaciones').insert({
            sos_id: payload.sosId,
            lat: payload.lat,
            lng: payload.lng,
            velocidad_kmh: payload.velocidadKmh ?? null,
        });
        // Actualizar también la posición principal del SOS (para el mapa del agente)
        await this.supabase
            .from('sos_alertas')
            .update({ lat: payload.lat, lng: payload.lng })
            .eq('id', payload.sosId)
            .eq('estado', 'activo');
    }
};
exports.LocationService = LocationService;
exports.LocationService = LocationService = LocationService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], LocationService);
//# sourceMappingURL=sos-location.service.js.map
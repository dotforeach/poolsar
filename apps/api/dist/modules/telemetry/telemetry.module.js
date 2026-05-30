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
var TelemetryService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelemetryModule = exports.TelemetryController = exports.TelemetryService = exports.ResumenRideDto = exports.EnviarTelemetriaDto = exports.EventoTelemetriaDto = exports.PuntoTelemetriaDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0 — Módulo Telemetría
// Pipeline: Sensor del celular → NestJS → InfluxDB 3 Core
// Eventos críticos también se persisten en PostgreSQL.
// =============================================================================
const common_1 = require("@nestjs/common");
const common_2 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const influxdb3_client_1 = require("@influxdata/influxdb3-client");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const auth_guard_1 = require("../../common/guards/auth.guard");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
const TELEMETRY_TYPES = [
    'frenada_brusca', 'aceleracion_brusca', 'curva_pronunciada',
    'exceso_velocidad', 'desvio_ruta', 'telefono_en_mano',
];
class PuntoTelemetriaDto {
}
exports.PuntoTelemetriaDto = PuntoTelemetriaDto;
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], PuntoTelemetriaDto.prototype, "lat", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], PuntoTelemetriaDto.prototype, "lng", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], PuntoTelemetriaDto.prototype, "velocidadKmh", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], PuntoTelemetriaDto.prototype, "acelerometroX", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], PuntoTelemetriaDto.prototype, "acelerometroY", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], PuntoTelemetriaDto.prototype, "acelerometroZ", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], PuntoTelemetriaDto.prototype, "rumbo", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PuntoTelemetriaDto.prototype, "timestamp", void 0);
class EventoTelemetriaDto {
}
exports.EventoTelemetriaDto = EventoTelemetriaDto;
__decorate([
    (0, class_validator_1.IsEnum)(TELEMETRY_TYPES),
    __metadata("design:type", String)
], EventoTelemetriaDto.prototype, "tipo", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], EventoTelemetriaDto.prototype, "severidad", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], EventoTelemetriaDto.prototype, "lat", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], EventoTelemetriaDto.prototype, "lng", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], EventoTelemetriaDto.prototype, "velocidadKmh", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], EventoTelemetriaDto.prototype, "valorSensor", void 0);
class EnviarTelemetriaDto {
}
exports.EnviarTelemetriaDto = EnviarTelemetriaDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], EnviarTelemetriaDto.prototype, "rideId", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(60),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PuntoTelemetriaDto),
    __metadata("design:type", Array)
], EnviarTelemetriaDto.prototype, "puntos", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => EventoTelemetriaDto),
    __metadata("design:type", Array)
], EnviarTelemetriaDto.prototype, "eventos", void 0);
class ResumenRideDto {
}
exports.ResumenRideDto = ResumenRideDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ResumenRideDto.prototype, "rideId", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], ResumenRideDto.prototype, "frenadasBruscas", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], ResumenRideDto.prototype, "aceleracionesBruscas", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], ResumenRideDto.prototype, "curvasPronunciadas", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], ResumenRideDto.prototype, "excesosVelocidad", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], ResumenRideDto.prototype, "desviosRuta", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], ResumenRideDto.prototype, "velocidadMaximaKmh", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], ResumenRideDto.prototype, "velocidadPromedioKmh", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], ResumenRideDto.prototype, "distanciaKm", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], ResumenRideDto.prototype, "duracionMin", void 0);
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let TelemetryService = TelemetryService_1 = class TelemetryService {
    constructor(config) {
        this.config = config;
        this.logger = new common_2.Logger(TelemetryService_1.name);
        // Penalizaciones por tipo de evento y severidad
        this.PENALIZACIONES = {
            frenada_brusca: [1.0, 2.5, 5.0],
            aceleracion_brusca: [0.5, 1.5, 3.0],
            curva_pronunciada: [0.5, 1.5, 3.0],
            exceso_velocidad: [2.0, 4.0, 8.0],
            desvio_ruta: [1.0, 2.0, 3.0],
            telefono_en_mano: [3.0, 5.0, 8.0],
        };
        this.influx = new influxdb3_client_1.InfluxDBClient({
            host: this.config.getOrThrow('INFLUXDB_URL'),
            token: this.config.getOrThrow('INFLUXDB_TOKEN'),
        });
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
    }
    /**
     * Recibe batch de puntos GPS + eventos y los escribe en InfluxDB.
     * Los eventos críticos también se persisten en PostgreSQL.
     */
    async procesarBatch(conductorAuthId, dto) {
        // Convertir auth_id → public.users.id → conductores.id
        const { data: user } = await this.supabase
            .from('users').select('id').eq('auth_id', conductorAuthId).single();
        if (!user)
            return;
        const { data: conductor } = await this.supabase
            .from('conductores')
            .select('id')
            .eq('user_id', user.id)
            .single();
        if (!conductor)
            return;
        const database = this.config.getOrThrow('INFLUXDB_BUCKET');
        const points = [];
        // Escribir cada punto GPS en InfluxDB
        for (const punto of dto.puntos) {
            const ts = punto.timestamp ? new Date(punto.timestamp) : new Date();
            points.push(influxdb3_client_1.Point.measurement('gps_tracking')
                .setTag('ride_id', dto.rideId)
                .setTag('conductor_id', conductor.id)
                .setField('lat', punto.lat)
                .setField('lng', punto.lng)
                .setField('velocidad_kmh', punto.velocidadKmh)
                .setField('accel_x', punto.acelerometroX)
                .setField('accel_y', punto.acelerometroY)
                .setField('accel_z', punto.acelerometroZ)
                .setField('rumbo', punto.rumbo)
                .setTimestamp(ts));
        }
        // Escribir eventos en InfluxDB
        if (dto.eventos?.length) {
            for (const evento of dto.eventos) {
                points.push(influxdb3_client_1.Point.measurement('telemetria_eventos')
                    .setTag('ride_id', dto.rideId)
                    .setTag('conductor_id', conductor.id)
                    .setTag('tipo', evento.tipo)
                    .setField('severidad', evento.severidad)
                    .setField('velocidad_kmh', evento.velocidadKmh ?? 0)
                    .setField('valor_sensor', evento.valorSensor ?? 0)
                    .setField('lat', evento.lat)
                    .setField('lng', evento.lng));
            }
            // Persistir eventos en PostgreSQL también (para queries SQL)
            const eventosDb = dto.eventos.map((e) => ({
                ride_id: dto.rideId,
                conductor_id: conductor.id,
                tipo: e.tipo,
                severidad: e.severidad,
                lat: e.lat,
                lng: e.lng,
                velocidad_kmh: e.velocidadKmh ?? null,
                valor_sensor: e.valorSensor ?? null,
                penalizacion: this.PENALIZACIONES[e.tipo]?.[e.severidad - 1] ?? 0,
            }));
            await this.supabase.from('telemetria_eventos').insert(eventosDb);
        }
        // Flush a InfluxDB en batch
        if (points.length > 0) {
            try {
                await this.influx.write(points, database);
            }
            catch (influxErr) {
                this.logger.warn(`Write to InfluxDB failed. ${influxErr.message}`);
            }
        }
    }
    /**
     * Al completar un ride, guarda el resumen y actualiza el driving_score.
     * El trigger fn_actualizar_driving_score se dispara automáticamente.
     */
    async guardarResumen(conductorAuthId, dto) {
        const { data: user } = await this.supabase
            .from('users').select('id').eq('auth_id', conductorAuthId).single();
        if (!user)
            return;
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', user.id).single();
        if (!conductor)
            return;
        // Calcular score del ride (100 - suma de penalizaciones, mínimo 0)
        const { data: eventos } = await this.supabase
            .from('telemetria_eventos')
            .select('penalizacion')
            .eq('ride_id', dto.rideId)
            .eq('conductor_id', conductor.id);
        const penalizacionTotal = (eventos ?? [])
            .reduce((sum, e) => sum + Number(e.penalizacion), 0);
        const scoreRide = Math.max(0, 100 - penalizacionTotal);
        await this.supabase.from('telemetria_resumen_ride').insert({
            ride_id: dto.rideId,
            conductor_id: conductor.id,
            frenadas_bruscas: dto.frenadasBruscas,
            aceleraciones_bruscas: dto.aceleracionesBruscas,
            curvas_pronunciadas: dto.curvasPronunciadas,
            excesos_velocidad: dto.excesosVelocidad,
            desvios_ruta: dto.desviosRuta,
            velocidad_maxima_kmh: dto.velocidadMaximaKmh ?? null,
            velocidad_promedio_kmh: dto.velocidadPromedioKmh ?? null,
            distancia_km: dto.distanciaKm ?? null,
            duracion_min: dto.duracionMin ?? null,
            score_ride: scoreRide,
            penalizacion_total: penalizacionTotal,
        });
        this.logger.log(`Resumen telemetría guardado — ride: ${dto.rideId}, score: ${scoreRide}`);
    }
    // ---------------------------------------------------------------------------
    // Reporte de telemetría por conductor (para web-admin)
    // ---------------------------------------------------------------------------
    async getReporteConductor(conductorId, opts) {
        // Resúmenes de rides
        let q = this.supabase
            .from('telemetria_resumen_ride')
            .select(`
        id, score_ride, penalizacion_total,
        frenadas_bruscas, aceleraciones_bruscas, curvas_pronunciadas,
        excesos_velocidad, desvios_ruta,
        velocidad_maxima_kmh, velocidad_promedio_kmh,
        distancia_km, duracion_min, generado_en,
        rides (hora_salida, origen_nombre, destino_nombre, estado)
      `)
            .eq('conductor_id', conductorId)
            .order('generado_en', { ascending: false })
            .limit(opts.limit);
        if (opts.desde)
            q = q.gte('generado_en', opts.desde);
        if (opts.hasta)
            q = q.lte('generado_en', opts.hasta);
        const { data: resumenes } = await q;
        // Eventos de los últimos 30 días
        const { data: eventosResumen } = await this.supabase
            .from('telemetria_eventos')
            .select('tipo, severidad')
            .eq('conductor_id', conductorId)
            .gte('registrado_en', new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString());
        // Contar por tipo y severidad
        const conteoEventos = (eventosResumen ?? []).reduce((acc, e) => {
            const key = `${e.tipo}_s${e.severidad}`;
            acc[key] = (acc[key] ?? 0) + 1;
            return acc;
        }, {});
        // Driving score del conductor
        const { data: conductor } = await this.supabase
            .from('conductores')
            .select('driving_score, rating_promedio, rides_completados_total')
            .eq('id', conductorId)
            .single();
        return {
            conductor: conductor ?? {},
            resumenes: resumenes ?? [],
            conteoEventos,
            totalRides: resumenes?.length ?? 0,
            scorePromedio: resumenes?.length
                ? (resumenes.reduce((s, r) => s + Number(r.score_ride), 0) / resumenes.length).toFixed(1)
                : null,
        };
    }
    // Conductores con driving_score bajo el umbral
    async getConductoresRiesgo(umbral = 70) {
        const { data } = await this.supabase
            .from('conductores')
            .select(`
        id, driving_score, rating_promedio, rides_completados_total,
        users (id, full_name, email, account_status)
      `)
            .lt('driving_score', umbral)
            .order('driving_score', { ascending: true })
            .limit(50);
        return data ?? [];
    }
    // Mi telemetría — conductor ve sus propios resúmenes
    async getMiTelemetria(conductorAuthId, limit) {
        const { data: user } = await this.supabase
            .from('users').select('id').eq('auth_id', conductorAuthId).single();
        if (!user)
            return [];
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', user.id).single();
        if (!conductor)
            return [];
        const { data } = await this.supabase
            .from('telemetria_resumen_ride')
            .select(`
        id, score_ride, penalizacion_total,
        frenadas_bruscas, aceleraciones_bruscas, curvas_pronunciadas,
        excesos_velocidad, distancia_km, duracion_min, generado_en,
        rides (hora_salida, origen_nombre, destino_nombre)
      `)
            .eq('conductor_id', conductor.id)
            .order('generado_en', { ascending: false })
            .limit(limit);
        return data ?? [];
    }
};
exports.TelemetryService = TelemetryService;
exports.TelemetryService = TelemetryService = TelemetryService_1 = __decorate([
    (0, common_2.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], TelemetryService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let TelemetryController = class TelemetryController {
    constructor(telemetryService) {
        this.telemetryService = telemetryService;
    }
    async batch(user, dto) {
        await this.telemetryService.procesarBatch(user.sub, dto);
    }
    async resumen(user, dto) {
        await this.telemetryService.guardarResumen(user.sub, dto);
    }
    // ---------------------------------------------------------------------------
    // Endpoints de reportes — solo moderador/administrador
    // ---------------------------------------------------------------------------
    async reporteConductor(conductorId, desde, hasta, limit = 20) {
        return this.telemetryService.getReporteConductor(conductorId, { desde, hasta, limit: Number(limit) });
    }
    async conductoresRiesgo(umbral = 70) {
        return this.telemetryService.getConductoresRiesgo(Number(umbral));
    }
    async miTelemetria(user, limit = 10) {
        return this.telemetryService.getMiTelemetria(user.sub, Number(limit));
    }
    // ---------------------------------------------------------------------------
    // Exportar CSV del reporte de un conductor
    // ---------------------------------------------------------------------------
    async exportarCsv(conductorId, desde, hasta, res) {
        const reporte = await this.telemetryService.getReporteConductor(conductorId, {
            desde, hasta, limit: 500,
        });
        const resumenes = reporte.resumenes;
        const header = [
            'Fecha', 'Ride ID', 'Ruta', 'Score', 'Penalización',
            'Frenadas', 'Aceleraciones', 'Curvas', 'Velocidad excedida',
            'Desvíos', 'Vel. máx (km/h)', 'Vel. prom (km/h)',
            'Distancia (km)', 'Duración (min)',
        ].join(',');
        const filas = resumenes.map((r) => {
            const ride = r['rides'];
            const ruta = ride
                ? `"${ride['origen_nombre'] ?? ''} → ${ride['destino_nombre'] ?? ''}"`
                : '—';
            return [
                new Date(String(r['generado_en'])).toLocaleDateString('es'),
                r['ride_id'],
                ruta,
                Number(r['score_ride']).toFixed(1),
                Number(r['penalizacion_total']).toFixed(2),
                r['frenadas_bruscas'],
                r['aceleraciones_bruscas'],
                r['curvas_pronunciadas'],
                r['excesos_velocidad'],
                r['desvios_ruta'],
                r['velocidad_maxima_kmh'] ?? 0,
                r['velocidad_promedio_kmh'] ?? 0,
                Number(r['distancia_km'] ?? 0).toFixed(2),
                r['duracion_min'] ?? 0,
            ].join(',');
        });
        const csv = [header, ...filas].join('\n');
        const fecha = new Date().toISOString().split('T')[0];
        const nombre = `telemetria_conductor_${conductorId.slice(0, 8)}_${fecha}.csv`;
        res.header('Content-Type', 'text/csv; charset=utf-8');
        res.header('Content-Disposition', `attachment; filename="${nombre}"`);
        res.send('\uFEFF' + csv); // BOM para Excel en Windows
    }
};
exports.TelemetryController = TelemetryController;
__decorate([
    (0, common_1.Post)('batch'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    (0, swagger_1.ApiOperation)({ summary: 'Enviar batch de telemetría GPS + eventos (conductor)' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, EnviarTelemetriaDto]),
    __metadata("design:returntype", Promise)
], TelemetryController.prototype, "batch", null);
__decorate([
    (0, common_1.Post)('resumen'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, common_1.HttpCode)(common_1.HttpStatus.NO_CONTENT),
    (0, swagger_1.ApiOperation)({ summary: 'Guardar resumen de telemetría al finalizar un ride' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, ResumenRideDto]),
    __metadata("design:returntype", Promise)
], TelemetryController.prototype, "resumen", null);
__decorate([
    (0, common_1.Get)('reportes/conductor/:conductorId'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Reporte de telemetría por conductor (admin/moderador)' }),
    __param(0, (0, common_1.Param)('conductorId')),
    __param(1, (0, common_1.Query)('desde')),
    __param(2, (0, common_1.Query)('hasta')),
    __param(3, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object]),
    __metadata("design:returntype", Promise)
], TelemetryController.prototype, "reporteConductor", null);
__decorate([
    (0, common_1.Get)('reportes/conductores-riesgo'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Lista de conductores con bajo driving_score (admin/moderador)' }),
    __param(0, (0, common_1.Query)('umbral')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], TelemetryController.prototype, "conductoresRiesgo", null);
__decorate([
    (0, common_1.Get)('reportes/mi-telemetria'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, swagger_1.ApiOperation)({ summary: 'Mi historial de telemetría (conductor)' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], TelemetryController.prototype, "miTelemetria", null);
__decorate([
    (0, common_1.Get)('reportes/conductor/:conductorId/csv'),
    (0, auth_guard_1.RequireRoles)('moderador', 'administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Descargar reporte CSV de telemetría por conductor' }),
    __param(0, (0, common_1.Param)('conductorId')),
    __param(1, (0, common_1.Query)('desde')),
    __param(2, (0, common_1.Query)('hasta')),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object]),
    __metadata("design:returntype", Promise)
], TelemetryController.prototype, "exportarCsv", null);
exports.TelemetryController = TelemetryController = __decorate([
    (0, swagger_1.ApiTags)('Telemetría'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, common_1.Controller)('telemetry'),
    __metadata("design:paramtypes", [TelemetryService])
], TelemetryController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_3 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
let TelemetryModule = class TelemetryModule {
};
exports.TelemetryModule = TelemetryModule;
exports.TelemetryModule = TelemetryModule = __decorate([
    (0, common_3.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (c) => ({
                    secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
                }),
            }),
        ],
        controllers: [TelemetryController],
        providers: [TelemetryService],
        exports: [TelemetryService],
    })
], TelemetryModule);
//# sourceMappingURL=telemetry.module.js.map
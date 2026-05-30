import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0 — Módulo Telemetría
// Pipeline: Sensor del celular → NestJS → InfluxDB 3 Core
// Eventos críticos también se persisten en PostgreSQL.
// =============================================================================
import {
  Controller, Post, Get, Body, Param, Query,
  UseGuards, HttpCode, HttpStatus, Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { Injectable, Logger }       from '@nestjs/common';
import { ConfigService }            from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { InfluxDBClient, Point }    from '@influxdata/influxdb3-client';
import {
  IsArray, IsNumber, IsString, IsEnum,
  IsOptional, ValidateNested, ArrayMaxSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
type TelemetryEventType = string;

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
const TELEMETRY_TYPES: TelemetryEventType[] = [
  'frenada_brusca', 'aceleracion_brusca', 'curva_pronunciada',
  'exceso_velocidad', 'desvio_ruta', 'telefono_en_mano',
];

export class PuntoTelemetriaDto {
  @IsNumber()   lat!: number;
  @IsNumber()   lng!: number;
  @IsNumber()   velocidadKmh!: number;
  @IsNumber()   acelerometroX!: number;
  @IsNumber()   acelerometroY!: number;
  @IsNumber()   acelerometroZ!: number;
  @IsNumber()   rumbo!: number;
  @IsOptional() @IsString() timestamp?: string;
}

export class EventoTelemetriaDto {
  @IsEnum(TELEMETRY_TYPES) tipo!: TelemetryEventType;
  @IsNumber()              severidad!: 1 | 2 | 3;
  @IsNumber()              lat!: number;
  @IsNumber()              lng!: number;
  @IsOptional() @IsNumber() velocidadKmh?: number;
  @IsOptional() @IsNumber() valorSensor?: number;
}

export class EnviarTelemetriaDto {
  @IsString()
  rideId!: string;

  // Batch de hasta 60 puntos GPS (1 por segundo durante 1 minuto)
  @IsArray() @ArrayMaxSize(60) @ValidateNested({ each: true }) @Type(() => PuntoTelemetriaDto)
  puntos!: PuntoTelemetriaDto[];

  // Eventos de manejo detectados en el cliente
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => EventoTelemetriaDto)
  eventos?: EventoTelemetriaDto[];
}

export class ResumenRideDto {
  @IsString() rideId!: string;
  @IsNumber() frenadasBruscas!: number;
  @IsNumber() aceleracionesBruscas!: number;
  @IsNumber() curvasPronunciadas!: number;
  @IsNumber() excesosVelocidad!: number;
  @IsNumber() desviosRuta!: number;
  @IsOptional() @IsNumber() velocidadMaximaKmh?: number;
  @IsOptional() @IsNumber() velocidadPromedioKmh?: number;
  @IsOptional() @IsNumber() distanciaKm?: number;
  @IsOptional() @IsNumber() duracionMin?: number;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class TelemetryService {
  private readonly logger   = new Logger(TelemetryService.name);
  private readonly influx:  InfluxDBClient;
  private readonly supabase: SupabaseRestClient;

  // Penalizaciones por tipo de evento y severidad
  private readonly PENALIZACIONES: Record<TelemetryEventType, number[]> = {
    frenada_brusca:      [1.0, 2.5, 5.0],
    aceleracion_brusca:  [0.5, 1.5, 3.0],
    curva_pronunciada:   [0.5, 1.5, 3.0],
    exceso_velocidad:    [2.0, 4.0, 8.0],
    desvio_ruta:         [1.0, 2.0, 3.0],
    telefono_en_mano:    [3.0, 5.0, 8.0],
  };

  constructor(private readonly config: ConfigService) {
    this.influx = new InfluxDBClient({
      host:  this.config.getOrThrow('INFLUXDB_URL'),
      token: this.config.getOrThrow('INFLUXDB_TOKEN'),
    });

    this.supabase = new SupabaseRestClient(this.config);
  }

  /**
   * Recibe batch de puntos GPS + eventos y los escribe en InfluxDB.
   * Los eventos críticos también se persisten en PostgreSQL.
   */
  async procesarBatch(conductorAuthId: string, dto: EnviarTelemetriaDto): Promise<void> {
    // Convertir auth_id → public.users.id → conductores.id
    const { data: user } = await this.supabase
      .from('users').select('id').eq('auth_id', conductorAuthId).single();
    if (!user) return;

    const { data: conductor } = await this.supabase
      .from('conductores')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (!conductor) return;

    const database = this.config.getOrThrow('INFLUXDB_BUCKET');
    const points: Point[] = [];

    // Escribir cada punto GPS en InfluxDB
    for (const punto of dto.puntos) {
      const ts = punto.timestamp ? new Date(punto.timestamp) : new Date();
      points.push(
        Point.measurement('gps_tracking')
          .setTag('ride_id',     dto.rideId)
          .setTag('conductor_id', conductor.id)
          .setField('lat',           punto.lat)
          .setField('lng',           punto.lng)
          .setField('velocidad_kmh', punto.velocidadKmh)
          .setField('accel_x',       punto.acelerometroX)
          .setField('accel_y',       punto.acelerometroY)
          .setField('accel_z',       punto.acelerometroZ)
          .setField('rumbo',         punto.rumbo)
          .setTimestamp(ts),
      );
    }

    // Escribir eventos en InfluxDB
    if (dto.eventos?.length) {
      for (const evento of dto.eventos) {
        points.push(
          Point.measurement('telemetria_eventos')
            .setTag('ride_id',     dto.rideId)
            .setTag('conductor_id', conductor.id)
            .setTag('tipo',         evento.tipo)
            .setField('severidad',    evento.severidad)
            .setField('velocidad_kmh', evento.velocidadKmh ?? 0)
            .setField('valor_sensor',  evento.valorSensor ?? 0)
            .setField('lat',           evento.lat)
            .setField('lng',           evento.lng),
        );
      }

      // Persistir eventos en PostgreSQL también (para queries SQL)
      const eventosDb = dto.eventos.map((e) => ({
        ride_id:      dto.rideId,
        conductor_id: conductor.id,
        tipo:         e.tipo,
        severidad:    e.severidad,
        lat:          e.lat,
        lng:          e.lng,
        velocidad_kmh: e.velocidadKmh ?? null,
        valor_sensor:  e.valorSensor ?? null,
        penalizacion:  this.PENALIZACIONES[e.tipo]?.[e.severidad - 1] ?? 0,
      }));

      await this.supabase.from('telemetria_eventos').insert(eventosDb);
    }

    // Flush a InfluxDB en batch
    if (points.length > 0) {
      try {
        await this.influx.write(points, database);
      } catch (influxErr: any) {
        this.logger.warn(`Write to InfluxDB failed. ${influxErr.message}`);
      }
    }
  }

  /**
   * Al completar un ride, guarda el resumen y actualiza el driving_score.
   * El trigger fn_actualizar_driving_score se dispara automáticamente.
   */
  async guardarResumen(conductorAuthId: string, dto: ResumenRideDto): Promise<void> {
    const { data: user } = await this.supabase
      .from('users').select('id').eq('auth_id', conductorAuthId).single();
    if (!user) return;

    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', user.id).single();
    if (!conductor) return;

    // Calcular score del ride (100 - suma de penalizaciones, mínimo 0)
    const { data: eventos } = await this.supabase
      .from('telemetria_eventos')
      .select('penalizacion')
      .eq('ride_id', dto.rideId)
      .eq('conductor_id', conductor.id);

    const penalizacionTotal = (eventos ?? [])
      .reduce((sum: number, e: { penalizacion: number }) => sum + Number(e.penalizacion), 0);
    const scoreRide = Math.max(0, 100 - penalizacionTotal);

    await this.supabase.from('telemetria_resumen_ride').insert({
      ride_id:               dto.rideId,
      conductor_id:          conductor.id,
      frenadas_bruscas:      dto.frenadasBruscas,
      aceleraciones_bruscas: dto.aceleracionesBruscas,
      curvas_pronunciadas:   dto.curvasPronunciadas,
      excesos_velocidad:     dto.excesosVelocidad,
      desvios_ruta:          dto.desviosRuta,
      velocidad_maxima_kmh:  dto.velocidadMaximaKmh ?? null,
      velocidad_promedio_kmh: dto.velocidadPromedioKmh ?? null,
      distancia_km:          dto.distanciaKm ?? null,
      duracion_min:          dto.duracionMin ?? null,
      score_ride:            scoreRide,
      penalizacion_total:    penalizacionTotal,
    });

    this.logger.log(`Resumen telemetría guardado — ride: ${dto.rideId}, score: ${scoreRide}`);
  }

  // ---------------------------------------------------------------------------
  // Reporte de telemetría por conductor (para web-admin)
  // ---------------------------------------------------------------------------
  async getReporteConductor(
    conductorId: string,
    opts: { desde?: string; hasta?: string; limit: number },
  ) {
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

    if (opts.desde) q = q.gte('generado_en', opts.desde);
    if (opts.hasta) q = q.lte('generado_en', opts.hasta);

    const { data: resumenes } = await q;

    // Eventos de los últimos 30 días
    const { data: eventosResumen } = await this.supabase
      .from('telemetria_eventos')
      .select('tipo, severidad')
      .eq('conductor_id', conductorId)
      .gte('registrado_en', new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString());

    // Contar por tipo y severidad
    const conteoEventos = (eventosResumen ?? []).reduce(
      (acc: Record<string, number>, e: { tipo: string; severidad: number }) => {
        const key = `${e.tipo}_s${e.severidad}`;
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    // Driving score del conductor
    const { data: conductor } = await this.supabase
      .from('conductores')
      .select('driving_score, rating_promedio, rides_completados_total')
      .eq('id', conductorId)
      .single();

    return {
      conductor:     conductor ?? {},
      resumenes:     resumenes ?? [],
      conteoEventos,
      totalRides:    resumenes?.length ?? 0,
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
  async getMiTelemetria(conductorAuthId: string, limit: number) {
    const { data: user } = await this.supabase
      .from('users').select('id').eq('auth_id', conductorAuthId).single();
    if (!user) return [];

    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', user.id).single();
    if (!conductor) return [];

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
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('Telemetría')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('telemetry')
export class TelemetryController {
  constructor(private readonly telemetryService: TelemetryService) {}

  @Post('batch')
  @RequireRoles('conductor')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Enviar batch de telemetría GPS + eventos (conductor)' })
  async batch(@CurrentUser() user: JwtPayload, @Body() dto: EnviarTelemetriaDto): Promise<void> {
    await this.telemetryService.procesarBatch(user.sub, dto);
  }

  @Post('resumen')
  @RequireRoles('conductor')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Guardar resumen de telemetría al finalizar un ride' })
  async resumen(@CurrentUser() user: JwtPayload, @Body() dto: ResumenRideDto): Promise<void> {
    await this.telemetryService.guardarResumen(user.sub, dto);
  }

  // ---------------------------------------------------------------------------
  // Endpoints de reportes — solo moderador/administrador
  // ---------------------------------------------------------------------------
  @Get('reportes/conductor/:conductorId')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Reporte de telemetría por conductor (admin/moderador)' })
  async reporteConductor(
    @Param('conductorId') conductorId: string,
    @Query('desde') desde?: string,
    @Query('hasta') hasta?: string,
    @Query('limit')  limit = 20,
  ) {
    return this.telemetryService.getReporteConductor(conductorId, { desde, hasta, limit: Number(limit) });
  }

  @Get('reportes/conductores-riesgo')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Lista de conductores con bajo driving_score (admin/moderador)' })
  async conductoresRiesgo(@Query('umbral') umbral = 70) {
    return this.telemetryService.getConductoresRiesgo(Number(umbral));
  }

  @Get('reportes/mi-telemetria')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Mi historial de telemetría (conductor)' })
  async miTelemetria(
    @CurrentUser() user: JwtPayload,
    @Query('limit') limit = 10,
  ) {
    return this.telemetryService.getMiTelemetria(user.sub, Number(limit));
  }

  // ---------------------------------------------------------------------------
  // Exportar CSV del reporte de un conductor
  // ---------------------------------------------------------------------------
  @Get('reportes/conductor/:conductorId/csv')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Descargar reporte CSV de telemetría por conductor' })
  async exportarCsv(
    @Param('conductorId') conductorId: string,
    @Query('desde') desde: string | undefined,
    @Query('hasta') hasta: string | undefined,
    @Res() res: any,
  ) {
    const reporte = await this.telemetryService.getReporteConductor(conductorId, {
      desde, hasta, limit: 500,
    });

    const resumenes = reporte.resumenes as Record<string, unknown>[];

    const header = [
      'Fecha', 'Ride ID', 'Ruta', 'Score', 'Penalización',
      'Frenadas', 'Aceleraciones', 'Curvas', 'Velocidad excedida',
      'Desvíos', 'Vel. máx (km/h)', 'Vel. prom (km/h)',
      'Distancia (km)', 'Duración (min)',
    ].join(',');

    const filas = resumenes.map((r) => {
      const ride = r['rides'] as Record<string, string> | null;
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

    const csv    = [header, ...filas].join('\n');
    const fecha  = new Date().toISOString().split('T')[0];
    const nombre = `telemetria_conductor_${conductorId.slice(0, 8)}_${fecha}.csv`;

    res.header('Content-Type', 'text/csv; charset=utf-8');
    res.header('Content-Disposition', `attachment; filename="${nombre}"`);
    res.send('\uFEFF' + csv); // BOM para Excel en Windows
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject:     [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
      }),
    }),
  ],
  controllers: [TelemetryController],
  providers:   [TelemetryService],
  exports:     [TelemetryService],
})
export class TelemetryModule {}

import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0 — Módulo SOS
// El más crítico del sistema. Botón de pánico para conductor y pasajero.
// Al activarse: notifica agentes de policía vía Supabase Realtime + SMS.
// =============================================================================
import {
  Controller, Post, Patch, Get,
  Body, Param, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Injectable, Logger }                   from '@nestjs/common';
import { ConfigService }                        from '@nestjs/config';
import { BadRequestException }                  from '@nestjs/common';
import { InjectQueue }                          from '@nestjs/bull';
import { Queue }                                from 'bullmq';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload, Public } from '../../common/guards/auth.guard';
import { LocationService } from './sos-location.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
type CreateSosDto = any; type SosAlerta = any;

// ---------------------------------------------------------------------------
// DTO
// ---------------------------------------------------------------------------
export class CreateSosRequestDto implements CreateSosDto {
  @IsOptional() @IsUUID()
  rideId?: string;

  @IsNumber()
  lat!: number;

  @IsNumber()
  lng!: number;
}

const SOS_ESTADOS = ['activo', 'atendido', 'falsa_alarma', 'cerrado'] as const;

/** Filtros del listado para el dashboard de policía (antes era un select directo a la BD). */
export class ListSosQueryDto {
  /** Lista separada por comas: `activo,atendido`. */
  @IsOptional() @IsString()
  estados?: string;

  /** Excluye un estado (el historial excluye `activo`). */
  @IsOptional() @IsIn(SOS_ESTADOS)
  excluirEstado?: (typeof SOS_ESTADOS)[number];

  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(200)
  limit?: number;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0)
  offset?: number;
}

export class UpdateSosDto {
  @IsString()
  estado!: 'atendido' | 'falsa_alarma' | 'cerrado';

  @IsOptional() @IsString()
  notasAtencion?: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class SosService {
  private readonly logger   = new Logger(SosService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(
    private readonly config: ConfigService,
    @InjectQueue('sos-notifications') private readonly sosQueue: Queue,
  ) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  /**
   * Activa una alerta SOS.
   * 1. Obtiene datos del usuario y ride (si aplica)
   * 2. Inserta en sos_alertas con datos denormalizados
   * 3. Encola notificaciones (SMS + push a agentes)
   * Supabase Realtime notifica al dashboard de policía automáticamente
   * por el INSERT en la tabla sos_alertas.
   */
  async activarSos(
    userId:    string,
    userRole:  string,
    dto:       CreateSosRequestDto,
  ): Promise<SosAlerta> {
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
    let vehiculoData: Partial<SosAlerta> = {};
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
        const v = (ride as any).vehiculos as any;
        vehiculoData = {
          vehiculoPlaca:  v['placa'],
          vehiculoMarca:  v['marca'],
          vehiculoModelo: v['modelo'],
          vehiculoColor:  v['color'],
        };
      }
    }

    // Insertar la alerta SOS
    const { data: alerta, error } = await this.supabase
      .from('sos_alertas')
      .insert({
        activado_por:         user.id,   // FK a public.users.id (no auth_id)
        activado_por_rol:     userRole,
        ride_id:              dto.rideId ?? null,
        lat:                  dto.lat,
        lng:                  dto.lng,
        afectado_nombre:      user.full_name,
        afectado_telefono:    user.phone,
        afectado_foto_url:    user.avatar_url,
        vehiculo_placa:       vehiculoData.vehiculoPlaca ?? null,
        vehiculo_marca:       vehiculoData.vehiculoMarca ?? null,
        vehiculo_modelo:      vehiculoData.vehiculoModelo ?? null,
        vehiculo_color:       vehiculoData.vehiculoColor ?? null,
        prioridad:            'alta',
        estado:               'activo',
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
      sosId:          alerta.id,
      userId:         user.id,    // public.users.id — NO auth_id
      lat:            dto.lat,
      lng:            dto.lng,
      nombreAfectado: user.full_name,
      telefono:       user.phone,
    }, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      priority: 1,
    });

    this.logger.warn(`SOS ACTIVADO — ID: ${alerta.id} por usuario: ${userId}`);
    return alerta as SosAlerta;
  }

  async actualizarSos(
    sosId:     string,
    agenteAuthId: string,
    dto:       UpdateSosDto,
  ): Promise<SosAlerta> {
    // Convertir auth_id → public.users.id para FK atendido_por
    const { data: agenteUser } = await this.supabase
      .from('users').select('id').eq('auth_id', agenteAuthId).single();
    const { data: agentePolicia } = await this.supabase
      .from('agentes_policia').select('id').eq('user_id', agenteUser?.id).single();

    const { data, error } = await this.supabase
      .from('sos_alertas')
      .update({
        estado:          dto.estado,
        notas_atencion:  dto.notasAtencion,
        atendido_por:    agentePolicia?.id ?? null,
        atendido_en:     new Date().toISOString(),
        cerrado_en:      ['atendido', 'falsa_alarma', 'cerrado'].includes(dto.estado)
                           ? new Date().toISOString()
                           : null,
      })
      .eq('id', sosId)
      .select()
      .single();
    if (error) throw new Error('Error actualizando SOS.');
    return data as SosAlerta;
  }

  /** Listado paginado con total, para el dashboard y el historial de policía. */
  async listarSos(q: ListSosQueryDto): Promise<{ data: SosAlerta[]; total: number }> {
    const estados = (q.estados ?? '').split(',').map((e) => e.trim()).filter(Boolean);
    const invalido = estados.find((e) => !(SOS_ESTADOS as readonly string[]).includes(e));
    if (invalido) throw new BadRequestException(`Estado inválido: ${invalido}`);

    const limit  = q.limit ?? 50;
    const offset = q.offset ?? 0;
    let query = this.supabase
      .from('sos_alertas')
      .select('*', { count: 'exact' })
      .order('activado_en', { ascending: false })
      .range(offset, offset + limit - 1);
    if (estados.length) query = query.in('estado', estados);
    if (q.excluirEstado) query = query.neq('estado', q.excluirEstado);

    const { data, count, error } = await query;
    if (error) throw new Error('Error obteniendo SOSs.');
    return { data: (data ?? []) as SosAlerta[], total: count ?? 0 };
  }

  async getSosActivos(): Promise<SosAlerta[]> {
    const { data, error } = await this.supabase
      .from('sos_alertas')
      .select('*')
      .eq('estado', 'activo')
      .order('activado_en', { ascending: false });

    if (error) throw new Error('Error obteniendo SOSs activos.');
    return (data ?? []) as SosAlerta[];
  }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('SOS')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('sos')
export class SosController {
  constructor(
    private readonly sosService:      SosService,
    private readonly locationService: LocationService,
  ) {}

  @Post()
  @RequireRoles('conductor', 'pasajero')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Activar botón de pánico SOS' })
  async activar(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateSosRequestDto,
  ): Promise<SosAlerta> {
    return this.sosService.activarSos(user.sub, user.user_role, dto);
  }

  @Get()
  @RequireRoles('agente_policia', 'administrador')
  @ApiOperation({ summary: 'Listar SOSs con filtros y paginación (dashboard e historial de policía)' })
  async listar(@Query() query: ListSosQueryDto) {
    return this.sosService.listarSos(query);
  }

  @Get('activos')
  @RequireRoles('agente_policia', 'administrador')
  @ApiOperation({ summary: 'Ver todos los SOSs activos (dashboard policía)' })
  async getActivos(): Promise<SosAlerta[]> {
    return this.sosService.getSosActivos();
  }

  @Patch(':id')
  @RequireRoles('agente_policia', 'administrador')
  @ApiOperation({ summary: 'Actualizar estado de un SOS (agente de policía)' })
  async actualizar(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateSosDto,
  ): Promise<SosAlerta> {
    return this.sosService.actualizarSos(id, user.sub, dto);
  }

  @Post('ubicacion')
  @RequireRoles('conductor', 'pasajero')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Actualizar ubicación GPS durante SOS activo' })
  async actualizarUbicacion(
    @CurrentUser() user: JwtPayload,
    @Body() body: { sosId: string; lat: number; lng: number; velocidadKmh?: number },
  ): Promise<void> {
    await this.locationService.actualizarUbicacionSos(user.sub, body);
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
import { Module }     from '@nestjs/common';
import { JwtModule }  from '@nestjs/jwt';
import { BullModule as BullRegisterModule } from '@nestjs/bull';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject:     [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow('JWT_SECRET'),
      }),
    }),
    BullRegisterModule.registerQueue({ name: 'sos-notifications' }),
  ],
  controllers: [SosController],
  providers:   [SosService, LocationService],
  exports:     [SosService, LocationService],
})
export class SosModule {}

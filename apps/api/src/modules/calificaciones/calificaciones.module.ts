import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.2.0 — Módulo Calificaciones
// Post-ride ratings bidireccionales: conductor ↔ pasajero.
// apps/api/src/modules/calificaciones/calificaciones.module.ts
// =============================================================================
import {
  Controller, Get, Post, Body, Param,
  UseGuards, HttpCode, HttpStatus,
  Injectable, Logger, NotFoundException,
  BadRequestException, Module,
} from '@nestjs/common';
import { ConfigService }         from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min, Max } from 'class-validator';
import { JwtAuthGuard, RolesGuard, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser }           from '../../common/decorators/current-user.decorator';
import { JwtModule }             from '@nestjs/jwt';

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
export class CrearCalificacionDto {
  @IsString()             rideId!:     string;
  @IsString()             evaluadoId!: string;  // public.users.id del evaluado
  @IsInt() @Min(1) @Max(5) puntuacion!: number;
  @IsOptional() @IsString() comentario?: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class CalificacionesService {
  private readonly logger   = new Logger(CalificacionesService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  // ---------------------------------------------------------------------------
  // Crear calificación post-ride
  // ---------------------------------------------------------------------------
  async crear(evaluadorAuthId: string, dto: CrearCalificacionDto) {
    // Obtener public.users.id del evaluador
    const { data: evaluador } = await this.supabase
      .from('users').select('id, role').eq('auth_id', evaluadorAuthId).single();
    if (!evaluador) throw new NotFoundException('Usuario no encontrado.');

    // Verificar que el ride está completado
    const { data: ride } = await this.supabase
      .from('rides').select('id, estado, conductor_id').eq('id', dto.rideId).single();

    if (!ride) throw new NotFoundException('Ride no encontrado.');
    if (ride.estado !== 'completado') {
      throw new BadRequestException('Solo puedes calificar rides completados.');
    }

    // Verificar que el evaluador participó en el ride
    const participoComoCondutor  = await this.verificarConductor(evaluador.id, ride.conductor_id);
    const participoComoPasajero  = await this.verificarPasajero(evaluador.id, dto.rideId);

    if (!participoComoCondutor && !participoComoPasajero) {
      throw new BadRequestException('No participaste en este ride.');
    }

    // Verificar que no calificó ya a esta persona en este ride
    const { data: existe } = await this.supabase
      .from('calificaciones')
      .select('id')
      .eq('ride_id', dto.rideId)
      .eq('evaluador_id', evaluador.id)
      .eq('evaluado_id', dto.evaluadoId)
      .single();

    if (existe) throw new BadRequestException('Ya calificaste a esta persona en este ride.');

    // Insertar calificación
    const { data, error } = await this.supabase
      .from('calificaciones')
      .insert({
        ride_id:      dto.rideId,
        evaluador_id: evaluador.id,
        evaluado_id:  dto.evaluadoId,
        puntuacion:   dto.puntuacion,
        comentario:   dto.comentario ?? null,
        tipo:         'post_ride',
      })
      .select()
      .single();
    if (error) throw new BadRequestException('Error guardando calificación.');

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
      }).catch(() => {});
    }
    return data;
  }

  // ---------------------------------------------------------------------------
  // Calificaciones pendientes del usuario
  // ---------------------------------------------------------------------------
  async getPendientes(authId: string) {
    const { data: user } = await this.supabase
      .from('users').select('id, role').eq('auth_id', authId).single();
    if (!user) throw new NotFoundException('Usuario no encontrado.');

    // Obtener rides completados en los últimos 7 días donde el usuario participó
    // y aún no calificó a la otra parte
    const { data } = await this.supabase
      .from('calificaciones_pendientes')
      .select('*')
      .or(
        user.role === 'conductor'
          ? `conductor_user_id.eq.${user.id}`
          : `pasajero_user_id.eq.${user.id}`
      );

    // Filtrar solo los que no han calificado aún
    return (data ?? []).filter((row: Record<string, unknown>) => {
      if (user.role === 'conductor') return !row['conductor_califico'];
      return !row['pasajero_califico'];
    });
  }

  // ---------------------------------------------------------------------------
  // Calificaciones recibidas por un usuario (perfil público)
  // ---------------------------------------------------------------------------
  async getRecibidas(userId: string, limit = 10) {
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
  private async verificarConductor(userId: string, conductorId: string): Promise<boolean> {
    const { data } = await this.supabase
      .from('conductores').select('id').eq('id', conductorId).eq('user_id', userId).single();
    return !!data;
  }

  private async verificarPasajero(userId: string, rideId: string): Promise<boolean> {
    const restUrl = this.config.getOrThrow('SUPABASE_REST_URL');
    const serviceKey = this.config.getOrThrow('SERVICE_ROLE_KEY');
    // Primero obtener el pasajero_id del usuario
    const pasajeroRes = await fetch(
      `${restUrl}/pasajeros?user_id=eq.${userId}&select=id`,
      { headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey } }
    );
    const pasajeros = pasajeroRes.ok ? await pasajeroRes.json() : [];
    if (!pasajeros.length) return false;
    const pasajeroId = pasajeros[0].id;
    // Luego verificar si participó en el ride
    const rideRes = await fetch(
      `${restUrl}/ride_pasajeros?ride_id=eq.${rideId}&pasajero_id=eq.${pasajeroId}&abordado=eq.true&select=id`,
      { headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey } }
    );
    const rows = rideRes.ok ? await rideRes.json() : [];
    return rows.length > 0;
  }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('Calificaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('calificaciones')
export class CalificacionesController {
  constructor(private readonly service: CalificacionesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Calificar a conductor o pasajero post-ride' })
  crear(@CurrentUser() user: JwtPayload, @Body() dto: CrearCalificacionDto) {
    return this.service.crear(user.sub, dto);
  }

  @Get('pendientes')
  @ApiOperation({ summary: 'Ver rides completados pendientes de calificar' })
  pendientes(@CurrentUser() user: JwtPayload) {
    return this.service.getPendientes(user.sub);
  }

  @Get('usuario/:userId')
  @ApiOperation({ summary: 'Ver calificaciones recibidas por un usuario (perfil público)' })
  recibidas(@Param('userId') userId: string) {
    return this.service.getRecibidas(userId);
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
@Module({
  imports: [
    JwtModule.registerAsync({
      inject:     [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
      }),
    }),
  ],
  controllers: [CalificacionesController],
  providers:   [CalificacionesService],
  exports:     [CalificacionesService],
})
export class CalificacionesModule {}

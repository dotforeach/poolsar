import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0  Módulo Rides
// Crear, buscar y gestionar viajes. Búsqueda por proximidad con PostGIS.
// Desembarco automático de rides al contador de suscripción via trigger SQL.
// =============================================================================
import {
  Controller, Post, Get, Patch, Body, Param,
  Query, UseGuards, HttpCode, HttpStatus,
  Injectable, Logger, NotFoundException, BadRequestException,
  Inject, forwardRef,
} from '@nestjs/common';

import { ConfigService }                          from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import {
  IsNumber, IsString, IsOptional, IsBoolean,
  IsISO8601, IsUUID, Min, Max,
} from 'class-validator';
import { Type }                                   from 'class-transformer';
import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser }                            from '../../common/decorators/current-user.decorator';
type Ride = any; type CreateRideDto = any; type SearchRidesDto = any;
import { NotificationsService }                  from '../notifications/notifications.module';

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
export class CreateRideRequestDto implements CreateRideDto {
  @IsUUID()           vehiculoId!: string;
  @IsString()         origenNombre!: string;
  @IsString()         origenDireccion!: string;
  @IsNumber() @Type(() => Number) origenLat!: number;
  @IsNumber() @Type(() => Number) origenLng!: number;
  @IsString()         destinoNombre!: string;
  @IsString()         destinoDireccion!: string;
  @IsNumber() @Type(() => Number) destinoLat!: number;
  @IsNumber() @Type(() => Number) destinoLng!: number;
  @IsNumber() @Min(1) @Max(8) @Type(() => Number) asientosDisponibles!: number;
  @IsISO8601()        horaSalida!: string;
  @IsOptional() @IsNumber() @Type(() => Number) precioSugerido?: number;
  @IsOptional() @IsString()   notas?: string;
  @IsOptional() @IsBoolean()  permiteEquipaje?: boolean;
  @IsOptional() @IsBoolean()  soloMujeres?: boolean;
}

export class SearchRidesQueryDto implements SearchRidesDto {
  @IsNumber() @Type(() => Number) origenLat!: number;
  @IsNumber() @Type(() => Number) origenLng!: number;
  @IsNumber() @Type(() => Number) destinoLat!: number;
  @IsNumber() @Type(() => Number) destinoLng!: number;
  @IsOptional() @IsNumber() @Min(0.5) @Max(20) @Type(() => Number) radiusKm?: number;
  @IsOptional() @IsISO8601() fecha?: string;
  @IsOptional() @IsNumber() @Min(1) @Type(() => Number) asientos?: number;
  @IsOptional() @IsBoolean() soloMujeres?: boolean;
}

export class UpdateRideStatusDto {
  @IsString()
  estado!: 'en_camino_pasajero' | 'en_curso' | 'completado' | 'cancelado_conductor';

  @IsOptional() @IsString()
  motivoCancelacion?: string;
}

export class RideLocationDto {
  @IsNumber() @Min(-90)  @Max(90)  @Type(() => Number) lat!: number;
  @IsNumber() @Min(-180) @Max(180) @Type(() => Number) lng!: number;
  @IsOptional() @IsNumber() @Min(0) @Max(400) @Type(() => Number) velocidadKmh?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(360) @Type(() => Number) rumbo?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(9999) @Type(() => Number) precisionM?: number;
}

export class RequestRideDto {
  @IsNumber() @Min(1) @Max(4) @Type(() => Number)
  asientos!: number;

  @IsOptional() @IsString()
  mensaje?: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class RidesService {
  private readonly logger   = new Logger(RidesService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(
    private readonly config: ConfigService,
    @Inject(forwardRef(() => NotificationsService))
    private readonly notifications: NotificationsService,
  ) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  /**
   * Resuelve el UUID interno de public.users a partir del auth_id del JWT.
   * auth_id (JWT sub)  public.users.id
   */
  private async getPublicUserId(authId: string): Promise<string> {
    const { data, error } = await this.supabase
      .from('users')
      .select('id')
      .eq('auth_id', authId)
      .single();
    if (error || !data) throw new NotFoundException('Usuario no encontrado.');
    return data.id as string;
  }

  /**
   * Crear un ride nuevo.
   * Valida que el conductor tenga suscripción activa y vehículo verificado.
   */
  async crear(conductorAuthId: string, dto: CreateRideRequestDto): Promise<Ride> {
    // Paso 1: auth_id  public.users.id  conductores.user_id
    const publicUserId = await this.getPublicUserId(conductorAuthId);

    const { data: conductor, error: cError } = await this.supabase
      .from('conductores')
      .select('id')
      .eq('user_id', publicUserId)
      .single();

    if (cError || !conductor) {
      throw new NotFoundException('Perfil de conductor no encontrado.');
    }

    // Validar que el vehículo pertenezca al conductor y esté verificado
    const { data: vehiculo, error: vError } = await this.supabase
      .from('vehiculos')
      .select('id, verificado, activo, soat_estado, revision_tecnica_estado, soat_vence, revision_tecnica_vence')
      .eq('id', dto.vehiculoId)
      .eq('conductor_id', conductor.id)
      .single();

    if (vError || !vehiculo) {
      throw new NotFoundException('Vehículo no encontrado o no pertenece a este conductor.');
    }

    if (!vehiculo.verificado || !vehiculo.activo) {
      throw new NotFoundException('El vehículo no está verificado o activo.');
    }

    const hoy = new Date().toISOString().split('T')[0];
    if (vehiculo.soat_vence && vehiculo.soat_vence < hoy) {
      throw new NotFoundException('El SOAT del vehículo está vencido.');
    }
    if (vehiculo.revision_tecnica_vence && vehiculo.revision_tecnica_vence < hoy) {
      throw new NotFoundException('La revisión técnica del vehículo está vencida.');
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
      throw new NotFoundException('No tienes suscripción activa o rides disponibles este mes.');
    }

    // Insertar el ride  la geometría PostGIS se genera en la DB
    const { data: ride, error: rError } = await this.supabase
      .from('rides')
      .insert({
        conductor_id:         conductor.id,
        vehiculo_id:          dto.vehiculoId,
        suscripcion_id:       suscripcion.id,
        origen_nombre:        dto.origenNombre,
        origen_direccion:     dto.origenDireccion,
        origen_lat:           dto.origenLat,
        origen_lng:           dto.origenLng,
        // PostGIS: generar el punto geográfico
        origen_geom:          `SRID=4326;POINT(${dto.origenLng} ${dto.origenLat})`,
        destino_nombre:       dto.destinoNombre,
        destino_direccion:    dto.destinoDireccion,
        destino_lat:          dto.destinoLat,
        destino_lng:          dto.destinoLng,
        destino_geom:         `SRID=4326;POINT(${dto.destinoLng} ${dto.destinoLat})`,
        asientos_disponibles: dto.asientosDisponibles,
        hora_salida:          dto.horaSalida,
        precio_sugerido:      dto.precioSugerido ?? null,
        notas:                dto.notas ?? null,
        permite_equipaje:     dto.permiteEquipaje ?? false,
        solo_mujeres:         dto.soloMujeres ?? false,
      })
      .select()
      .single();

    if (rError) {
      this.logger.error('Error creando ride:', rError.message);
      throw new NotFoundException('Error al crear el ride.');
    }

    return ride as Ride;
  }

  /**
   * Buscar rides disponibles por proximidad al origen.
   * Usa ST_DWithin de PostGIS para filtrar por radio en km.
   */
  async buscar(dto: SearchRidesQueryDto): Promise<Ride[]> {
    const radiusMetros = (dto.radiusKm ?? 2) * 1000;

    // Llamar a función RPC de Supabase que ejecuta la query PostGIS
    const { data, error } = await this.supabase.rpc('buscar_rides_cercanos', {
      p_origen_lat:   dto.origenLat,
      p_origen_lng:   dto.origenLng,
      p_radio_metros: radiusMetros,
      p_fecha:        dto.fecha ?? null,
      p_asientos:     dto.asientos ?? 1,
      p_solo_mujeres: dto.soloMujeres ?? false,
    });

    if (error) {
      this.logger.error('Error buscando rides:', error.message);
      return [];
    }

    return (data ?? []) as Ride[];
  }

  /**
   * Actualizar el estado de un ride.
   * El trigger fn_descontar_ride_suscripcion se activa en la DB
   * cuando el estado cambia a 'en_camino_pasajero'.
   */
  async actualizarEstado(
    rideId:          string,
    conductorAuthId: string,
    dto:             UpdateRideStatusDto,
  ): Promise<Ride> {
    const publicUserId = await this.getPublicUserId(conductorAuthId);
    const { data: conductor } = await this.supabase
      .from('conductores')
      .select('id')
      .eq('user_id', publicUserId)
      .single();

    if (!conductor) throw new NotFoundException('Conductor no encontrado.');

    const updateData: Record<string, unknown> = { estado: dto.estado };
    if (dto.estado === 'en_curso')            updateData['iniciado_en']         = new Date().toISOString();
    if (dto.estado === 'completado')           updateData['completado_en']       = new Date().toISOString();
    if (dto.estado.startsWith('cancelado'))   {
      updateData['cancelado_en']       = new Date().toISOString();
      updateData['motivo_cancelacion'] = dto.motivoCancelacion ?? null;
    }

    const { data, error } = await this.supabase
      .from('rides')
      .update(updateData)
      .eq('id', rideId)
      .eq('conductor_id', conductor.id)
      .select()
      .single();

    if (error) throw new NotFoundException('No se pudo actualizar el ride.');
    return data as Ride;
  }

  /**
   * Posición GPS del conductor durante el ride. Se publica en tiempo real a los
   * pasajeros (trigger NOTIFY → WebSocket). El conductor se toma del JWT:
   * ya no se confía en un conductor_id enviado por el cliente.
   */
  async registrarUbicacion(rideId: string, conductorAuthId: string, dto: RideLocationDto): Promise<void> {
    const publicUserId = await this.getPublicUserId(conductorAuthId);
    const { data: ride } = await this.supabase
      .from('rides')
      .select('id, estado, conductores(id, user_id)')
      .eq('id', rideId)
      .single();
    // se valida que el ride sea de este conductor
    if (!ride || ride.conductores?.user_id !== publicUserId) {
      throw new NotFoundException('Ride no encontrado.');
    }
    if (!['en_camino_pasajero', 'en_curso'].includes(ride.estado)) {
      throw new BadRequestException('El ride no está activo.');
    }
    const { error } = await this.supabase.from('ubicaciones_tiempo_real').insert({
      ride_id:       rideId,
      conductor_id:  ride.conductores.id,
      lat:           dto.lat,
      lng:           dto.lng,
      velocidad_kmh: dto.velocidadKmh ?? null,
      rumbo:         dto.rumbo ?? null,
      precision_m:   dto.precisionM ?? null,
    });
    if (error) throw new BadRequestException('No se pudo registrar la ubicación.');
  }

  /**
   * Pasajero solicita unirse a un ride.
   */
  async solicitarRide(
    rideId:         string,
    pasajeroAuthId: string,
    dto:            RequestRideDto,
  ) {
    const publicUserId = await this.getPublicUserId(pasajeroAuthId);
    const { data: pasajero } = await this.supabase
      .from('pasajeros')
      .select('id')
      .eq('user_id', publicUserId)
      .single();

    if (!pasajero) throw new NotFoundException('Perfil de pasajero no encontrado.');

    const { data, error } = await this.supabase
      .from('ride_solicitudes')
      .insert({
        ride_id:    rideId,
        pasajero_id: pasajero.id,
        asientos:   dto.asientos,
        mensaje:    dto.mensaje ?? null,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') throw new NotFoundException('Ya tienes una solicitud para este ride.');
      throw new NotFoundException('Error al solicitar el ride.');
    }

    // Notificar al conductor  fire and forget, no bloquea la respuesta
    this.notificarSolicitud(rideId, pasajero.id).catch(() => {});

    return data;
  }

  private async notificarSolicitud(rideId: string, pasajeroId: string): Promise<void> {

    // Query separada para obtener el conductor_id del ride
    const { data: ride } = await this.supabase
      .from('rides')
      .select('origen_nombre, destino_nombre, conductor_id')
      .eq('id', rideId)
      .single();
    if (!ride?.conductor_id) return;

    // Query separada para obtener el user_id del conductor
    const { data: conductor } = await this.supabase
      .from('conductores')
      .select('user_id')
      .eq('id', ride.conductor_id)
      .single();
    if (!conductor?.user_id) return;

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

    await this.notifications.enviarPush(
      conductor.user_id,
      'Nueva solicitud de ride',
      `${pasNombre} quiere unirse: ${ride.origen_nombre}  ${ride.destino_nombre}`,
      { tipo: 'ride_solicitud', ride_id: rideId },
    );
  }

  async getSolicitudes(rideId: string, conductorAuthId: string) {
    const publicUserId = await this.getPublicUserId(conductorAuthId);
    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', publicUserId).single();
    if (!conductor) throw new NotFoundException('Conductor no encontrado.');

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

  async responderSolicitud(
    solicitudId:      string,
    conductorAuthId:  string,
    estado:           'aceptada' | 'rechazada',
  ) {
    const publicUserId = await this.getPublicUserId(conductorAuthId);
    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', publicUserId).single();

    const { data: solicitud } = await this.supabase
      .from('ride_solicitudes')
      .select('id, ride_id, pasajero_id, asientos, rides(conductor_id)')
      .eq('id', solicitudId)
      .single();

    if (!solicitud || ((solicitud as any).rides as any)?.['conductor_id'] !== conductor?.id) {
      throw new NotFoundException('Solicitud no encontrada.');
    }

    const { data, error } = await this.supabase
      .from('ride_solicitudes')
      .update({ estado, respondido_en: new Date().toISOString() })
      .eq('id', solicitudId)
      .select()
      .single();

    if (error) throw new NotFoundException('Error actualizando solicitud.');

    if (estado === 'aceptada') {
      await this.supabase.from('ride_pasajeros').insert({
        ride_id:      solicitud.ride_id,
        pasajero_id:  solicitud.pasajero_id,
        solicitud_id: solicitudId,
        asientos:     solicitud.asientos,
      });
      // Incrementar asientos ocupados
      await this.supabase.rpc('incrementar_asientos_ocupados', {
        p_ride_id:  solicitud.ride_id,
        p_asientos: solicitud.asientos,
      });
    }


    // Notificar al pasajero
    const { data: pasajeroUser } = await this.supabase
      .from('pasajeros').select('user_id').eq('id', solicitud.pasajero_id).single();
    if (pasajeroUser?.user_id) {
      const titulo = estado === 'aceptada' ? 'Solicitud aceptada' : 'Solicitud no disponible';
      const cuerpo = estado === 'aceptada' ? 'El conductor acepto tu solicitud.' : 'El conductor no pudo aceptar tu solicitud.';
      await this.notifications.enviarPush(
        pasajeroUser.user_id, titulo, cuerpo,
        { tipo: 'ride_aceptado', ride_id: solicitud.ride_id, estado },
      );
    }
    return data;
  }

  async confirmarPin(rideId: string, pasajeroAuthId: string, pin: string) {
    const { data: ride } = await this.supabase
      .from('rides')
      .select('pin_verificacion, estado')
      .eq('id', rideId)
      .single();

    if (!ride) throw new NotFoundException('Ride no encontrado.');
    if (ride.pin_verificacion !== pin) throw new BadRequestException('PIN incorrecto.');

    // Convertir auth_id (JWT sub)  public.users.id  pasajeros.id
    const publicUserId = await this.getPublicUserId(pasajeroAuthId);
    const { data: pasajero } = await this.supabase
      .from('pasajeros').select('id').eq('user_id', publicUserId).single();

    if (!pasajero) throw new NotFoundException('Perfil de pasajero no encontrado.');

    await this.supabase
      .from('ride_pasajeros')
      .update({ abordado: true, abordado_en: new Date().toISOString() })
      .eq('ride_id', rideId)
      .eq('pasajero_id', pasajero.id);

    return { message: 'Abordaje confirmado exitosamente.' };
  }

  async getRide(rideId: string): Promise<Ride> {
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

    if (error || !data) throw new NotFoundException('Ride no encontrado.');

    // Aplanar campos del conductor y vehículo para la respuesta
    const conductor = data.conductor as Record<string, unknown>;
    const vehiculo  = data.vehiculo  as Record<string, unknown>;
    const condUser  = conductor?.['users'] as Record<string, string> | null;

    return {
      ...data,
      conductor_nombre:    condUser?.['full_name']       ?? null,
      conductor_rating:    conductor?.['rating_promedio'] ?? null,
      conductor_score:     conductor?.['driving_score']   ?? null,
      conductor_telefono:  condUser?.['phone']            ?? null,
      conductor_foto_url:  condUser?.['avatar_url']       ?? null,
      vehiculo_placa:      vehiculo?.['placa']    ?? null,
      vehiculo_marca:      vehiculo?.['marca']    ?? null,
      vehiculo_modelo:     vehiculo?.['modelo']   ?? null,
      vehiculo_color:      vehiculo?.['color']    ?? null,
    } as unknown as Ride;
  }

  async getMisRides(authId: string, role: string): Promise<Ride[]> {
    // authId = JWT sub (auth.users UUID)  convertir a public.users.id
    const publicUserId = await this.getPublicUserId(authId);

    if (role === 'conductor') {
      const { data: conductor } = await this.supabase
        .from('conductores').select('id').eq('user_id', publicUserId).single();
      if (!conductor) return [];

      const { data } = await this.supabase
        .from('rides')
        .select('*')
        .eq('conductor_id', conductor.id)
        .order('hora_salida', { ascending: false })
        .limit(20);
      return (data ?? []) as Ride[];
    }

    // Pasajero  rides en los que está inscrito
    const { data: pasajero } = await this.supabase
      .from('pasajeros').select('id').eq('user_id', publicUserId).single();
    if (!pasajero) return [];

    const { data } = await this.supabase
      .from('ride_pasajeros')
      .select('rides(*)')
      .eq('pasajero_id', pasajero.id)
      .order('created_at', { ascending: false })
      .limit(20);

    return ((data ?? []).map((rp: Record<string, unknown>) => rp['rides'])) as Ride[];
  }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('Rides')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('rides')
export class RidesController {
  constructor(private readonly ridesService: RidesService) {}

  @Post()
  @RequireRoles('conductor')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Publicar un nuevo ride' })
  crear(@CurrentUser() user: JwtPayload, @Body() dto: CreateRideRequestDto) {
    return this.ridesService.crear(user.sub, dto);
  }

  @Get('buscar')
  @RequireRoles('pasajero')
  @ApiOperation({ summary: 'Buscar rides por proximidad (PostGIS)' })
  buscar(@Query() query: SearchRidesQueryDto) {
    return this.ridesService.buscar(query);
  }

  @Get('mis-rides')
  @RequireRoles('conductor', 'pasajero')
  @ApiOperation({ summary: 'Ver mis rides (conductor o pasajero)' })
  misSolicitudes(@CurrentUser() user: JwtPayload) {
    return this.ridesService.getMisRides(user.sub, user.user_role);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ver detalle de un ride por ID' })
  getRide(@Param('id') id: string) {
    return this.ridesService.getRide(id);
  }

  @Patch(':id/estado')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Actualizar estado del ride (conductor)' })
  actualizarEstado(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateRideStatusDto,
  ) {
    return this.ridesService.actualizarEstado(id, user.sub, dto);
  }

  @Post(':id/ubicacion')
  @RequireRoles('conductor')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Publicar la posición GPS del conductor (tiempo real para los pasajeros)' })
  async ubicacion(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: RideLocationDto,
  ): Promise<void> {
    await this.ridesService.registrarUbicacion(id, user.sub, dto);
  }

  @Post(':id/solicitar')
  @RequireRoles('pasajero')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Solicitar unirse a un ride' })
  solicitar(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: RequestRideDto,
  ) {
    return this.ridesService.solicitarRide(id, user.sub, dto);
  }

  @Get(':id/solicitudes')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Ver solicitudes de pasajeros de un ride' })
  getSolicitudes(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.ridesService.getSolicitudes(id, user.sub);
  }

  @Patch('solicitudes/:id')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Aceptar o rechazar solicitud de pasajero' })
  responderSolicitud(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { estado: 'aceptada' | 'rechazada' },
  ) {
    return this.ridesService.responderSolicitud(id, user.sub, body.estado);
  }

  @Post(':id/confirmar-pin')
  @RequireRoles('pasajero')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirmar PIN de abordaje (pasajero)' })
  confirmarPin(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() body: { pin: string },
  ) {
    return this.ridesService.confirmarPin(id, user.sub, body.pin);
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
import { Module } from '@nestjs/common';
import { JwtModule }          from '@nestjs/jwt';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject:     [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.getOrThrow('JWT_SECRET'),
      }),
    }),
    forwardRef(() => NotificationsModule),
  ],
  controllers: [RidesController],
  providers:   [RidesService],
  exports:     [RidesService],
})
export class RidesModule {}

import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0 — Módulo Moderación
// Gestión de incidentes, cola de verificación, reportes entre usuarios.
// Solo accesible para roles: moderador y administrador.
// =============================================================================
import {
  Controller, Get, Post, Patch,
  Body, Param, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsArray } from 'class-validator';
import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
export class CrearIncidenteDto {
  @IsOptional() @IsString() rideId?: string;
  @IsOptional() @IsString() reportadoContra?: string;
  @IsString() titulo!: string;
  @IsString() descripcion!: string;
  @IsOptional() @IsArray() evidenciaUrls?: string[];
}

export class ActualizarIncidenteDto {
  @IsEnum(['en_revision', 'resuelto', 'cerrado', 'escalado'])
  estado!: string;

  @IsOptional() @IsString() resolucion?: string;
  @IsOptional() @IsString() asignadoA?: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class ModerationService {
  private readonly logger = new Logger(ModerationService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  // ---------------------------------------------------------------------------
  // Incidentes — cualquier usuario puede reportar
  // ---------------------------------------------------------------------------
  async crearIncidente(authId: string, dto: CrearIncidenteDto) {
    const { data: user } = await this.supabase
      .from('users').select('id').eq('auth_id', authId).single();
    if (!user) throw new NotFoundException('Usuario no encontrado.');

    const { data, error } = await this.supabase
      .from('incidentes')
      .insert({
        ride_id: dto.rideId ?? null,
        reportado_por: user.id,
        reportado_contra: dto.reportadoContra ?? null,
        titulo: dto.titulo,
        descripcion: dto.descripcion,
        evidencia_urls: dto.evidenciaUrls ?? [],
        estado: 'abierto',
      })
      .select()
      .single();

    if (error) throw new NotFoundException('Error creando incidente.');
    this.logger.log(`Incidente creado: ${data.id} por ${user.id}`);
    return data;
  }

  async getIncidentes(estado?: string, page: number = 1, limit: number = 20) {
    let query = this.supabase
      .from('incidentes')
      .select(`
        *,
        reportador:users!reportado_por (full_name, email, role),
        acusado:users!reportado_contra (full_name, email, role),
        rides (id, estado, hora_salida)
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (estado) query = query.eq('estado', estado);

    const { data, count, error } = await query;
    if (error) throw new NotFoundException('Error obteniendo incidentes.');

    return {
      data: data ?? [],
      total: count ?? 0,
      page,
      totalPages: Math.ceil((count ?? 0) / limit),
    };
  }

  async getIncidente(id: string) {
    const { data, error } = await this.supabase
      .from('incidentes')
      .select(`
        *,
        reportador:users!reportado_por (*),
        acusado:users!reportado_contra (*),
        rides (*)
      `)
      .eq('id', id)
      .single();

    if (error) throw new NotFoundException('Incidente no encontrado.');
    return data;
  }

  async actualizarIncidente(moderadorAuthId: string, id: string, dto: ActualizarIncidenteDto) {
    const { data: mod } = await this.supabase
      .from('users').select('id').eq('auth_id', moderadorAuthId).single();

    const updates: Record<string, unknown> = {
      estado: dto.estado,
      asignado_a: dto.asignadoA ?? mod?.id,
    };

    if (dto.resolucion) {
      updates['resolucion'] = dto.resolucion;
      updates['resuelto_en'] = new Date().toISOString();
    }

    const { data, error } = await this.supabase
      .from('incidentes')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw new NotFoundException('Incidente no encontrado.');

    await this.supabase.from('audit_log').insert({
      usuario_id: mod?.id,
      accion: `incidente_${dto.estado}`,
      tabla_afectada: 'incidentes',
      registro_id: id,
      datos_despues: updates,
    });

    return data;
  }

  // ---------------------------------------------------------------------------
  // Cola de verificación — documentos y vehículos pendientes
  // ---------------------------------------------------------------------------
  async getColaVerificacion() {
    const [docs, vehiculos] = await Promise.all([
      this.supabase
        .from('documentos_identidad')
        .select(`
          id, tipo, numero, estado, fecha_vencimiento, created_at,
          url_frente, url_reverso, url_selfie,
          users (id, full_name, email, phone, role)
        `)
        .eq('estado', 'pendiente')
        .order('created_at', { ascending: true })
        .limit(50),

      this.supabase
        .from('vehiculos')
        .select(`
          id, marca, modelo, anio, placa, color, soat_estado, revision_tecnica_estado, verificado, created_at,
          conductores (
            users (full_name, email, phone)
          )
        `)
        .eq('verificado', false)
        .order('created_at', { ascending: true })
        .limit(50),
    ]);

    return {
      documentosPendientes: docs.data ?? [],
      vehiculosPendientes: vehiculos.data ?? [],
      total: (docs.data?.length ?? 0) + (vehiculos.data?.length ?? 0),
    };
  }

  async getDocumentosHistorial(estado: string) {
    const { data } = await this.supabase
      .from('documentos_identidad')
      .select(`
      id, tipo, numero, estado, fecha_vencimiento, created_at, updated_at,
      url_frente, url_reverso, url_selfie, notas_revision,
      users (id, full_name, email, phone, role)
    `)
      .eq('estado', estado)
      .order('updated_at', { ascending: false })
      .limit(100);
    return data ?? [];
  }

  // ---------------------------------------------------------------------------
  // Estadísticas para el panel del moderador
  // ---------------------------------------------------------------------------
  async getEstadisticas() {
    const [incidentesAbiertos, docsPendientes, vehiculosPendientes, cuentasSuspendidas] =
      await Promise.all([
        this.supabase
          .from('incidentes')
          .select('id', { count: 'exact', head: true })
          .eq('estado', 'abierto'),
        this.supabase
          .from('documentos_identidad')
          .select('id', { count: 'exact', head: true })
          .eq('estado', 'pendiente'),
        this.supabase
          .from('vehiculos')
          .select('id', { count: 'exact', head: true })
          .eq('verificado', false),
        this.supabase
          .from('users')
          .select('id', { count: 'exact', head: true })
          .eq('account_status', 'suspendido_temporal'),
      ]);

    return {
      incidentesAbiertos: incidentesAbiertos.count ?? 0,
      documentosPendientes: docsPendientes.count ?? 0,
      vehiculosPendientes: vehiculosPendientes.count ?? 0,
      cuentasSuspendidas: cuentasSuspendidas.count ?? 0,
    };
  }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('Moderación')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('moderation')
export class ModerationController {
  constructor(private readonly service: ModerationService) { }

  // Cualquier usuario puede crear un incidente
  @Post('incidentes')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Reportar un incidente' })
  crear(@CurrentUser() user: JwtPayload, @Body() dto: CrearIncidenteDto) {
    return this.service.crearIncidente(user.sub, dto);
  }

  @Get('incidentes')
  @RequireRoles('moderador', 'administrador')
  @ApiQuery({ name: 'estado', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiOperation({ summary: 'Listar incidentes (moderador)' })
  getIncidentes(
    @Query('estado') estado?: string,
    @Query('page') page: number = 1,
  ) {
    return this.service.getIncidentes(estado, page);
  }

  @Get('incidentes/:id')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Ver detalle de incidente' })
  getIncidente(@Param('id') id: string) {
    return this.service.getIncidente(id);
  }

  @Patch('incidentes/:id')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Actualizar estado de incidente (moderador)' })
  actualizar(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: ActualizarIncidenteDto,
  ) {
    return this.service.actualizarIncidente(user.sub, id, dto);
  }

  @Get('cola-verificacion')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Ver cola de documentos y vehículos pendientes' })
  colaVerificacion() {
    return this.service.getColaVerificacion();
  }

  @Get('documentos')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Historial de documentos por estado' })
  documentosHistorial(@Query('estado') estado = 'aprobado') {
    return this.service.getDocumentosHistorial(estado);
  }

  @Get('estadisticas')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Estadísticas del panel de moderación' })
  estadisticas() {
    return this.service.getEstadisticas();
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
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
      }),
    }),
  ],
  controllers: [ModerationController],
  providers: [ModerationService],
  exports: [ModerationService],
})
export class ModerationModule { }

import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0 — Módulo Vehicles
// CRUD de vehículos del conductor. Validación de SOAT y revisión técnica.
// Un conductor puede tener varios vehículos, solo uno activo a la vez.
// =============================================================================
import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, UseGuards, HttpCode, HttpStatus,
  NotFoundException, BadRequestException,
} from '@nestjs/common';
import { Injectable, Logger }    from '@nestjs/common';
import { ConfigService }         from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  IsString, IsNumber, IsOptional, IsBoolean,
  IsDateString, Min, Max, MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
export class CreateVehiculoDto {
  @IsString() @MaxLength(50)  marca!: string;
  @IsString() @MaxLength(50)  modelo!: string;
  @IsNumber() @Min(1990) @Max(2027) @Type(() => Number) anio!: number;
  @IsString() @MaxLength(30)  color!: string;
  @IsString() @MaxLength(20)  placa!: string;
  @IsNumber() @Min(1) @Max(8) @Type(() => Number) capacidadPasajeros!: number;

  // Fotos (URLs ya subidas a MinIO)
  @IsOptional() @IsString() fotoFrenteUrl?: string;
  @IsOptional() @IsString() fotoInteriorUrl?: string;
  @IsOptional() @IsString() fotoLateralUrl?: string;

  // SOAT
  @IsOptional() @IsString()     soatNumero?: string;
  @IsOptional() @IsDateString() soatVence?: string;
  @IsOptional() @IsString()     soatUrl?: string;

  // Revisión técnica
  @IsOptional() @IsDateString() revisionTecnicaVence?: string;
  @IsOptional() @IsString()     revisionTecnicaUrl?: string;
}

export class UpdateVehiculoDto {
  @IsOptional() @IsString() @MaxLength(30)  color?: string;
  @IsOptional() @IsString() @MaxLength(20)  placa?: string;
  @IsOptional() @IsNumber() @Min(1) @Max(8) @Type(() => Number) capacidadPasajeros?: number;
  @IsOptional() @IsString() fotoFrenteUrl?: string;
  @IsOptional() @IsString() fotoInteriorUrl?: string;
  @IsOptional() @IsString() fotoLateralUrl?: string;
  @IsOptional() @IsString()     soatNumero?: string;
  @IsOptional() @IsDateString() soatVence?: string;
  @IsOptional() @IsString()     soatUrl?: string;
  @IsOptional() @IsDateString() revisionTecnicaVence?: string;
  @IsOptional() @IsString()     revisionTecnicaUrl?: string;
}

export class VerificarVehiculoDto {
  @IsBoolean() verificado!: boolean;
  @IsOptional() @IsString() notas?: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class VehiclesService {
  private readonly logger   = new Logger(VehiclesService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  async getMisVehiculos(conductorAuthId: string) {
    const conductorId = await this.getConductorId(conductorAuthId);
    const { data } = await this.supabase
      .from('vehiculos')
      .select('*')
      .eq('conductor_id', conductorId)
      .order('created_at', { ascending: false });
    return data ?? [];
  }

  async crear(conductorAuthId: string, dto: CreateVehiculoDto) {
    const conductorId = await this.getConductorId(conductorAuthId);

    // Verificar que la placa no exista
    const { data: existing } = await this.supabase
      .from('vehiculos')
      .select('id')
      .eq('placa', dto.placa.toUpperCase())
      .single();

    if (existing) throw new BadRequestException('Ya existe un vehículo con esa placa.');

    const { data, error } = await this.supabase
      .from('vehiculos')
      .insert({
        conductor_id:              conductorId,
        marca:                     dto.marca,
        modelo:                    dto.modelo,
        anio:                      dto.anio,
        color:                     dto.color,
        placa:                     dto.placa.toUpperCase(),
        capacidad_pasajeros:       dto.capacidadPasajeros,
        foto_frente_url:           dto.fotoFrenteUrl ?? null,
        foto_interior_url:         dto.fotoInteriorUrl ?? null,
        foto_lateral_url:          dto.fotoLateralUrl ?? null,
        soat_numero:               dto.soatNumero ?? null,
        soat_vence:                dto.soatVence ?? null,
        soat_url:                  dto.soatUrl ?? null,
        soat_estado:               dto.soatUrl ? 'pendiente' : 'pendiente',
        revision_tecnica_vence:    dto.revisionTecnicaVence ?? null,
        revision_tecnica_url:      dto.revisionTecnicaUrl ?? null,
        revision_tecnica_estado:   dto.revisionTecnicaUrl ? 'pendiente' : 'pendiente',
        activo:                    true,
        verificado:                false,
      })
      .select()
      .single();

    if (error) {
      this.logger.error('Error creando vehículo:', error.message);
      throw new BadRequestException('Error al registrar el vehículo.');
    }

    return data;
  }

  async actualizar(conductorAuthId: string, vehiculoId: string, dto: UpdateVehiculoDto) {
    const conductorId = await this.getConductorId(conductorAuthId);

    const updates: Record<string, unknown> = {};
    if (dto.color)                updates['color']                    = dto.color;
    if (dto.placa)                updates['placa']                    = dto.placa.toUpperCase();
    if (dto.capacidadPasajeros)   updates['capacidad_pasajeros']      = dto.capacidadPasajeros;
    if (dto.fotoFrenteUrl)        updates['foto_frente_url']          = dto.fotoFrenteUrl;
    if (dto.fotoInteriorUrl)      updates['foto_interior_url']        = dto.fotoInteriorUrl;
    if (dto.fotoLateralUrl)       updates['foto_lateral_url']         = dto.fotoLateralUrl;
    if (dto.soatNumero)           updates['soat_numero']              = dto.soatNumero;
    if (dto.soatVence)            updates['soat_vence']               = dto.soatVence;
    if (dto.soatUrl) {
      updates['soat_url']    = dto.soatUrl;
      updates['soat_estado'] = 'pendiente';  // Requiere re-verificación
    }
    if (dto.revisionTecnicaVence) updates['revision_tecnica_vence']   = dto.revisionTecnicaVence;
    if (dto.revisionTecnicaUrl) {
      updates['revision_tecnica_url']    = dto.revisionTecnicaUrl;
      updates['revision_tecnica_estado'] = 'pendiente';
    }

    const { data, error } = await this.supabase
      .from('vehiculos')
      .update(updates)
      .eq('id', vehiculoId)
      .eq('conductor_id', conductorId)
      .select()
      .single();

    if (error) throw new NotFoundException('Vehículo no encontrado.');
    return data;
  }

  async toggleActivo(conductorAuthId: string, vehiculoId: string, activo: boolean) {
    const conductorId = await this.getConductorId(conductorAuthId);

    // Si se activa este vehículo, desactivar los demás
    if (activo) {
      await this.supabase
        .from('vehiculos')
        .update({ activo: false })
        .eq('conductor_id', conductorId)
        .neq('id', vehiculoId);
    }

    const { data, error } = await this.supabase
      .from('vehiculos')
      .update({ activo })
      .eq('id', vehiculoId)
      .eq('conductor_id', conductorId)
      .select()
      .single();

    if (error) throw new NotFoundException('Vehículo no encontrado.');
    return data;
  }

  // Verificación por moderador/admin
  async verificarVehiculo(
    moderadorAuthId: string,
    vehiculoId:      string,
    dto:             VerificarVehiculoDto,
  ) {
    const { data: moderador } = await this.supabase
      .from('users').select('id').eq('auth_id', moderadorAuthId).single();

    const { data, error } = await this.supabase
      .from('vehiculos')
      .update({
        verificado:               dto.verificado,
        soat_estado:              dto.verificado ? 'aprobado' : 'rechazado',
        revision_tecnica_estado:  dto.verificado ? 'aprobado' : 'rechazado',
      })
      .eq('id', vehiculoId)
      .select()
      .single();

    if (error) throw new NotFoundException('Vehículo no encontrado.');

    // Audit log
    await this.supabase.from('audit_log').insert({
      usuario_id:     moderador?.id,
      accion:         dto.verificado ? 'vehiculo_verificado' : 'vehiculo_rechazado',
      tabla_afectada: 'vehiculos',
      registro_id:    vehiculoId,
      datos_despues:  { verificado: dto.verificado, notas: dto.notas },
    });

    return data;
  }

  // Obtener vehículos pendientes de verificación (moderador/admin)
  async getPendientesVerificacion() {
    const { data } = await this.supabase
      .from('vehiculos')
      .select(`
        *,
        conductores (
          id,
          users (full_name, email)
        )
      `)
      .eq('verificado', false)
      .order('created_at', { ascending: true });
    return data ?? [];
  }

  private async getConductorId(authId: string): Promise<string> {
    const { data: user } = await this.supabase
      .from('users').select('id').eq('auth_id', authId).single();
    if (!user) throw new NotFoundException('Usuario no encontrado.');

    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', user.id).single();
    if (!conductor) throw new NotFoundException('Perfil de conductor no encontrado.');
    return conductor.id;
  }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('Vehículos')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehiclesService: VehiclesService) {}

  @Get()
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Ver mis vehículos' })
  getMisVehiculos(@CurrentUser() user: JwtPayload) {
    return this.vehiclesService.getMisVehiculos(user.sub);
  }

  @Post()
  @RequireRoles('conductor')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registrar nuevo vehículo' })
  crear(@CurrentUser() user: JwtPayload, @Body() dto: CreateVehiculoDto) {
    return this.vehiclesService.crear(user.sub, dto);
  }

  @Patch(':id')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Actualizar datos del vehículo' })
  actualizar(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateVehiculoDto,
  ) {
    return this.vehiclesService.actualizar(user.sub, id, dto);
  }

  @Patch(':id/activar')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Activar/desactivar vehículo para rides' })
  toggleActivo(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { activo: boolean },
  ) {
    return this.vehiclesService.toggleActivo(user.sub, id, body.activo);
  }

  // Moderación
  @Get('pendientes-verificacion')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Ver vehículos pendientes de verificación (moderador)' })
  pendientes() {
    return this.vehiclesService.getPendientesVerificacion();
  }

  @Patch(':id/verificar')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Verificar o rechazar vehículo (moderador)' })
  verificar(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: VerificarVehiculoDto,
  ) {
    return this.vehiclesService.verificarVehiculo(user.sub, id, dto);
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
  controllers: [VehiclesController],
  providers:   [VehiclesService],
  exports:     [VehiclesService],
})
export class VehiclesModule {}

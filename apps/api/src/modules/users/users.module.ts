import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0 — Módulo Users
// Perfiles de usuario, documentos KYC, contactos de emergencia.
// Compartido por todos los roles.
// =============================================================================
import {
  Controller, Get, Patch, Post, Delete,
  Body, Param, Query, UseGuards, HttpCode, HttpStatus,
  NotFoundException, BadRequestException,
} from '@nestjs/common';
import { Injectable, Logger }    from '@nestjs/common';
import { ConfigService }         from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  IsString, IsOptional, IsBoolean, IsDateString,
  IsEnum, IsPhoneNumber, IsUUID, MaxLength,
} from 'class-validator';
import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
export class UpdateProfileDto {
  @IsOptional() @IsString() @MaxLength(100)
  fullName?: string;

  @IsOptional() @IsString()
  phone?: string;

  @IsOptional() @IsDateString()
  dateOfBirth?: string;

  @IsOptional() @IsString()
  avatarUrl?: string;
}

export class UpdateConductorProfileDto {
  @IsOptional() @IsBoolean() preferenciaMusica?: boolean;
  @IsOptional() @IsBoolean() preferenciaAc?: boolean;
  @IsOptional() @IsBoolean() preferenciaSilencio?: boolean;
}

export class CreateContactoEmergenciaDto {
  @IsString() @MaxLength(100) nombre!: string;
  @IsString()                 telefono!: string;
  @IsString() @MaxLength(50)  relacion!: string;
  @IsOptional() @IsBoolean()  esPrincipal?: boolean;
}

export class CreateDocumentoDto {
  @IsEnum(['dui', 'pasaporte', 'licencia_conducir'])
  tipo!: string;

  @IsString() @MaxLength(50)
  numero!: string;

  @IsOptional() @IsDateString()
  fechaVencimiento?: string;

  @IsString() urlFrente!: string;
  @IsOptional() @IsString() urlReverso?: string;
  @IsOptional() @IsString() urlSelfie?: string;
}

export class VerificarDocumentoDto {
  @IsEnum(['aprobado', 'rechazado'])
  estado!: 'aprobado' | 'rechazado';

  @IsOptional() @IsString()
  notasRevision?: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class UsersService {
  private readonly logger   = new Logger(UsersService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  // ---------------------------------------------------------------------------
  // Perfil propio
  // ---------------------------------------------------------------------------
  async getMiPerfil(authId: string) {
    const restUrl = this.config.getOrThrow('SUPABASE_REST_URL');
    const serviceKey = this.config.getOrThrow('SERVICE_ROLE_KEY');
    const headers = {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
    };

    // Query principal sin joins para evitar ambiguedad de FK
    const userRes = await fetch(
      `${restUrl}/users?auth_id=eq.${authId}&select=*`,
      { headers }
    );
    if (!userRes.ok) throw new NotFoundException('Perfil no encontrado.');
    const users = await userRes.json();
    if (!users || !users[0]) throw new NotFoundException('Perfil no encontrado.');
    const user = users[0];

    // Queries paralelas para relaciones
    const [conductorRes, pasajeroRes, docsRes, suscripcionesRes, contactosRes] = await Promise.all([
      fetch(`${restUrl}/conductores?user_id=eq.${user.id}&select=*`, { headers }),
      fetch(`${restUrl}/pasajeros?user_id=eq.${user.id}&select=*`, { headers }),
      fetch(`${restUrl}/documentos_identidad?user_id=eq.${user.id}&select=id,tipo,estado,created_at`, { headers }),
      fetch(`${restUrl}/suscripciones?user_id=eq.${user.id}&select=*&order=created_at.desc&limit=1`, { headers }),
      fetch(`${restUrl}/contactos_emergencia?user_id=eq.${user.id}&select=*`, { headers }),
    ]);

    const [conductores, pasajeros, documentos_identidad, suscripciones, contactos_emergencia] = await Promise.all([
      conductorRes.json(),
      pasajeroRes.json(),
      docsRes.json(),
      suscripcionesRes.json(),
      contactosRes.json(),
    ]);

    return {
      ...user,
      conductores:         conductores ?? [],
      pasajeros:           pasajeros ?? [],
      documentos_identidad: documentos_identidad ?? [],
      suscripciones:       suscripciones ?? [],
      contactos_emergencia: contactos_emergencia ?? [],
    };
  }
  async actualizarPerfil(authId: string, dto: UpdateProfileDto) {
    const updates: Record<string, unknown> = {};
    if (dto.fullName)    updates['full_name']     = dto.fullName;
    if (dto.phone)       updates['phone']          = dto.phone;
    if (dto.dateOfBirth) updates['date_of_birth']  = dto.dateOfBirth;
    if (dto.avatarUrl)   updates['avatar_url']     = dto.avatarUrl;

    const { data, error } = await this.supabase
      .from('users')
      .update(updates)
      .eq('auth_id', authId)
      .select()
      .single();

    if (error) throw new BadRequestException('Error actualizando perfil.');
    return data;
  }

  // ---------------------------------------------------------------------------
  // Contactos de emergencia
  // ---------------------------------------------------------------------------
  async getContactosEmergencia(authId: string) {
    const userId = await this.getUserId(authId);
    const { data } = await this.supabase
      .from('contactos_emergencia')
      .select('*')
      .eq('user_id', userId)
      .order('es_principal', { ascending: false });
    return data ?? [];
  }

  async crearContactoEmergencia(authId: string, dto: CreateContactoEmergenciaDto) {
    const userId = await this.getUserId(authId);

    // Si es principal, desmarcar el anterior principal
    if (dto.esPrincipal) {
      await this.supabase
        .from('contactos_emergencia')
        .update({ es_principal: false })
        .eq('user_id', userId)
        .eq('es_principal', true);
    }

    const { data, error } = await this.supabase
      .from('contactos_emergencia')
      .insert({
        user_id:     userId,
        nombre:      dto.nombre,
        telefono:    dto.telefono,
        relacion:    dto.relacion,
        es_principal: dto.esPrincipal ?? false,
      })
      .select()
      .single();

    if (error) throw new BadRequestException('Error creando contacto de emergencia.');
    return data;
  }

  async eliminarContactoEmergencia(authId: string, contactoId: string) {
    const userId = await this.getUserId(authId);
    const { error } = await this.supabase
      .from('contactos_emergencia')
      .delete()
      .eq('id', contactoId)
      .eq('user_id', userId);

    if (error) throw new NotFoundException('Contacto no encontrado.');
    return { message: 'Contacto eliminado.' };
  }

  // ---------------------------------------------------------------------------
  // Documentos de identidad (KYC)
  // ---------------------------------------------------------------------------
  async getDocumentos(authId: string) {
    const userId = await this.getUserId(authId);
    const { data } = await this.supabase
      .from('documentos_identidad')
      .select('id, tipo, numero, estado, fecha_vencimiento, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    return data ?? [];
  }

  async subirDocumento(authId: string, dto: CreateDocumentoDto) {
    const userId = await this.getUserId(authId);

    // Marcar documentos anteriores del mismo tipo como reemplazados
    await this.supabase
      .from('documentos_identidad')
      .update({ estado: 'vencido' })
      .eq('user_id', userId)
      .eq('tipo', dto.tipo)
      .eq('estado', 'pendiente');

    const { data, error } = await this.supabase
      .from('documentos_identidad')
      .insert({
        user_id:          userId,
        tipo:             dto.tipo,
        numero:           dto.numero,
        fecha_vencimiento: dto.fechaVencimiento ?? null,
        url_frente:       dto.urlFrente,
        url_reverso:      dto.urlReverso ?? null,
        url_selfie:       dto.urlSelfie ?? null,
        estado:           'pendiente',
      })
      .select()
      .single();

    if (error) throw new BadRequestException('Error subiendo documento.');
    return data;
  }

  // ---------------------------------------------------------------------------
  // Verificación de documentos (solo moderador/admin)
  // ---------------------------------------------------------------------------
  async verificarDocumento(
    moderadorAuthId: string,
    documentoId:     string,
    dto:             VerificarDocumentoDto,
  ) {
    const moderadorId = await this.getUserId(moderadorAuthId);

    const { data, error } = await this.supabase
      .from('documentos_identidad')
      .update({
        estado:         dto.estado,
        revisado_por:   moderadorId,
        notas_revision: dto.notasRevision ?? null,
      })
      .eq('id', documentoId)
      .select()
      .single();

    if (error) throw new NotFoundException('Documento no encontrado.');

    // Registrar en audit_log
    await this.supabase.from('audit_log').insert({
      usuario_id:     moderadorId,
      accion:         `documento_${dto.estado}`,
      tabla_afectada: 'documentos_identidad',
      registro_id:    documentoId,
      datos_despues:  { estado: dto.estado, notas: dto.notasRevision },
    });

    return data;
  }

  // ---------------------------------------------------------------------------
  // Gestión de cuentas (solo moderador/admin)
  // ---------------------------------------------------------------------------
  async suspenderCuenta(
    moderadorAuthId: string,
    userId:          string,
    motivo:          string,
    permanente:      boolean = false,
  ) {
    const moderadorId = await this.getUserId(moderadorAuthId);
    const nuevoEstado = permanente ? 'suspendido_permanente' : 'suspendido_temporal';

    const { error } = await this.supabase
      .from('users')
      .update({ account_status: nuevoEstado })
      .eq('id', userId);

    if (error) throw new BadRequestException('Error suspendiendo cuenta.');

    await this.supabase.from('audit_log').insert({
      usuario_id:     moderadorId,
      accion:         'suspension_cuenta',
      tabla_afectada: 'users',
      registro_id:    userId,
      datos_despues:  { account_status: nuevoEstado, motivo },
    });

    return { message: `Cuenta ${nuevoEstado}.` };
  }

  async reactivarCuenta(moderadorAuthId: string, userId: string) {
    const moderadorId = await this.getUserId(moderadorAuthId);

    await this.supabase
      .from('users')
      .update({ account_status: 'activo' })
      .eq('id', userId);

    await this.supabase.from('audit_log').insert({
      usuario_id:     moderadorId,
      accion:         'reactivacion_cuenta',
      tabla_afectada: 'users',
      registro_id:    userId,
      datos_despues:  { account_status: 'activo' },
    });

    return { message: 'Cuenta reactivada.' };
  }

  // Buscar usuarios — solo moderador/admin
  /*async buscarUsuarios(query: string, role?: string) {
    let req = this.supabase
      .from('users')
      .select('id, full_name, email, phone, role, account_status, created_at')
    //.or(`full_name.ilike.%${query}%,email.ilike.%${query}%`)
      .or(`full_name.ilike.*${query}*,email.ilike.*${query}*`)
      .limit(20);

    if (role) req = req.eq('role', role);
    const { data } = await req;
    return data ?? [];
  }*/


  async buscarUsuarios(query: string, role?: string) {
  console.log('Query:', query, 'Role:', role);
  let req = this.supabase
    .from('users')
    .select('id, full_name, email, phone, role, account_status, created_at')
    .or(`full_name.ilike.*${query}*,email.ilike.*${query}*`)
    .limit(20);
  if (role) req = req.eq('role', role);
  const { data, error } = await req;
  console.log('Data:', data, 'Error:', error);
  return data ?? [];
}

  // Perfil público de un usuario (para pasajeros ver al conductor)
  async getPerfilPublico(userId: string) {
    const { data, error } = await this.supabase
      .from('users')
      .select(`
        id, full_name, avatar_url, role,
        conductores (
          driving_score, rating_promedio, rating_total_votos,
          rides_completados_total, antecedentes_verificados, licencia_verificada
        )
      `)
      .eq('id', userId)
      .single();

    if (error || !data) throw new NotFoundException('Perfil no encontrado.');

    // No exponer datos sensibles
    return {
      id:          data.id,
      full_name:   data.full_name,
      avatar_url:  data.avatar_url,
      role:        data.role,
      conductores: data.conductores,
    };
  }

  // Helper: obtener user_id desde auth_id
  private async getUserId(authId: string): Promise<string> {
    const { data } = await this.supabase
      .from('users').select('id').eq('auth_id', authId).single();
    if (!data) throw new NotFoundException('Usuario no encontrado.');
    return data.id;
  }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // Buscar usuarios — moderador/admin
  @Get('buscar')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Buscar usuarios por nombre o email (moderador)' })
  buscarUsuarios(
    @Query('q')    q:    string = '',
    @Query('role') role: string = '',
  ) {
    return this.usersService.buscarUsuarios(q, role || undefined);
  }

  @Get('perfil-publico/:id')
  @ApiOperation({ summary: 'Ver perfil público de un conductor (para pasajeros)' })
  perfilPublico(@Param('id') id: string) {
    return this.usersService.getPerfilPublico(id);
  }

  @Get('me')
  @ApiOperation({ summary: 'Ver mi perfil completo' })
  getMiPerfil(@CurrentUser() user: JwtPayload) {
    return this.usersService.getMiPerfil(user.sub);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Actualizar mi perfil' })
  actualizarPerfil(@CurrentUser() user: JwtPayload, @Body() dto: UpdateProfileDto) {
    return this.usersService.actualizarPerfil(user.sub, dto);
  }

  // Contactos de emergencia
  @Get('me/contactos-emergencia')
  @ApiOperation({ summary: 'Ver mis contactos de emergencia' })
  getContactos(@CurrentUser() user: JwtPayload) {
    return this.usersService.getContactosEmergencia(user.sub);
  }

  @Post('me/contactos-emergencia')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Agregar contacto de emergencia' })
  crearContacto(@CurrentUser() user: JwtPayload, @Body() dto: CreateContactoEmergenciaDto) {
    return this.usersService.crearContactoEmergencia(user.sub, dto);
  }

  @Delete('me/contactos-emergencia/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar contacto de emergencia' })
  eliminarContacto(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.usersService.eliminarContactoEmergencia(user.sub, id);
  }

  // Documentos KYC
  @Get('me/documentos')
  @ApiOperation({ summary: 'Ver mis documentos de identidad' })
  getDocumentos(@CurrentUser() user: JwtPayload) {
    return this.usersService.getDocumentos(user.sub);
  }

  @Post('me/documentos')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Subir documento de identidad para verificación' })
  subirDocumento(@CurrentUser() user: JwtPayload, @Body() dto: CreateDocumentoDto) {
    return this.usersService.subirDocumento(user.sub, dto);
  }

  // Moderación (solo moderador/admin)
  @Patch('documentos/:id/verificar')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Verificar o rechazar documento KYC (moderador)' })
  verificarDocumento(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: VerificarDocumentoDto,
  ) {
    return this.usersService.verificarDocumento(user.sub, id, dto);
  }

  @Post(':id/suspender')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Suspender cuenta de usuario (moderador)' })
  suspender(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() body: { motivo: string; permanente?: boolean },
  ) {
    return this.usersService.suspenderCuenta(user.sub, id, body.motivo, body.permanente);
  }

  @Post(':id/reactivar')
  @RequireRoles('moderador', 'administrador')
  @ApiOperation({ summary: 'Reactivar cuenta de usuario (moderador)' })
  reactivar(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.usersService.reactivarCuenta(user.sub, id);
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
  controllers: [UsersController],
  providers:   [UsersService],
  exports:     [UsersService],
})
export class UsersModule {}

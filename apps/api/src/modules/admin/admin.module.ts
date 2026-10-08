import { SupabaseRestClient } from '../../common/supabase-rest.client';
import { randomBytes } from 'crypto';
import { AuthModule } from '../auth/auth.module';
import { CredentialsService, EmailTakenError } from '../auth/credentials.service';
// =============================================================================
// poolsar v0.2.2 — Módulo Admin
// Cambios respecto a v0.1:
//   - GET /admin/metrics/rides-semana  — rides completados por día últimos 7d
//   - GET /admin/metrics/ingresos-mensuales — ingresos reales por mes últimos 6m
//   (antes el dashboard usaba datos mock hardcodeados)
// =============================================================================
import {
  Controller, Get, Post,
  Body, Query, UseGuards,
} from '@nestjs/common';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
type UserRole = 'conductor' | 'pasajero' | 'admin' | 'policia' | 'empresa' | 'agente_policia' | 'administrador' | 'moderador';

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
export class CreateRolPrivilegiadoDto {
  @IsString() email!: string;
  @IsEnum(['moderador', 'agente_policia', 'administrador', 'admin_organizacion'])
  role!: string;
  @IsString() fullName!: string;
  @IsOptional() @IsString() badgeNumero?: string;
  @IsOptional() @IsString() unidad?: string;
  @IsOptional() @IsString() organizacionId?: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(
    private readonly config: ConfigService,
    private readonly credentials: CredentialsService,
  ) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  // ---------------------------------------------------------------------------
  // Métricas generales del sistema
  // ---------------------------------------------------------------------------
  async getDashboardMetrics() {
    const hoy = new Date().toISOString().split('T')[0];
    const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString().split('T')[0];

    const [
      totalUsuarios, conductoresActivos, pasajerosActivos,
      ridesCompletadosHoy, ridesCompletadosMes,
      suscripcionesActivas, ingresosMes,
      sosActivosMes, incidentesAbiertos,
    ] = await Promise.all([
      this.supabase.from('users').select('id', { count: 'exact', head: true }),
      this.supabase.from('users').select('id', { count: 'exact', head: true })
        .eq('role', 'conductor').eq('account_status', 'activo'),
      this.supabase.from('users').select('id', { count: 'exact', head: true })
        .eq('role', 'pasajero').eq('account_status', 'activo'),
      this.supabase.from('rides').select('id', { count: 'exact', head: true })
        .eq('estado', 'completado').gte('completado_en', hoy),
      this.supabase.from('rides').select('id', { count: 'exact', head: true })
        .eq('estado', 'completado').gte('completado_en', inicioMes),
      this.supabase.from('suscripciones').select('id', { count: 'exact', head: true })
        .eq('estado', 'activa'),
      this.supabase.from('pagos').select('monto')
        .eq('estado', 'completado').gte('created_at', inicioMes),
      this.supabase.from('sos_alertas').select('id', { count: 'exact', head: true })
        .gte('activado_en', inicioMes),
      this.supabase.from('incidentes').select('id', { count: 'exact', head: true })
        .eq('estado', 'abierto'),
    ]);

    const ingresosTotalMes = (ingresosMes.data ?? [])
      .reduce((sum: number, p: { monto: number }) => sum + Number(p.monto), 0);

    return {
      usuarios: {
        total: totalUsuarios.count ?? 0,
        conductoresActivos: conductoresActivos.count ?? 0,
        pasajerosActivos: pasajerosActivos.count ?? 0,
      },
      rides: {
        completadosHoy: ridesCompletadosHoy.count ?? 0,
        completadosMes: ridesCompletadosMes.count ?? 0,
      },
      finanzas: {
        suscripcionesActivas: suscripcionesActivas.count ?? 0,
        ingresosMesUsd: ingresosTotalMes,
      },
      seguridad: {
        sosActivadosMes: sosActivosMes.count ?? 0,
        incidentesAbiertos: incidentesAbiertos.count ?? 0,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Rides por día — últimos 7 días
  // Para el gráfico de barras del dashboard (antes era mock hardcodeado)
  // ---------------------------------------------------------------------------
  async getRidesPorDia(): Promise<{ dia: string; rides: number }[]> {
    const dias: { dia: string; rides: number }[] = [];

    for (let i = 6; i >= 0; i--) {
      const fecha = new Date();
      fecha.setDate(fecha.getDate() - i);
      const inicio = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).toISOString();
      const fin = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 1).toISOString();

      const { count } = await this.supabase
        .from('rides').select('id', { count: 'exact', head: true })
        .eq('estado', 'completado')
        .gte('completado_en', inicio)
        .lt('completado_en', fin);

      dias.push({
        dia: fecha.toLocaleDateString('es', { weekday: 'short' }),
        rides: count ?? 0,
      });
    }

    return dias;
  }

  // ---------------------------------------------------------------------------
  // Ingresos por mes — últimos 6 meses
  // Para el gráfico de líneas del dashboard (antes era mock hardcodeado)
  // ---------------------------------------------------------------------------
  async getIngresosMensuales(): Promise<{ mes: string; usd: number }[]> {
    const meses: { mes: string; usd: number }[] = [];

    for (let i = 5; i >= 0; i--) {
      const fecha = new Date();
      fecha.setMonth(fecha.getMonth() - i);
      const inicio = new Date(fecha.getFullYear(), fecha.getMonth(), 1).toISOString().split('T')[0]!;
      const finFecha = new Date(fecha.getFullYear(), fecha.getMonth() + 1, 0);
      const fin = new Date(finFecha.getFullYear(), finFecha.getMonth(), finFecha.getDate() + 1)
        .toISOString().split('T')[0]!;

      const { data } = await this.supabase
        .from('pagos').select('monto')
        .eq('estado', 'completado')
        .gte('created_at', inicio)
        .lt('created_at', fin);

      const total = (data ?? []).reduce((s: number, p: { monto: number }) => s + Number(p.monto), 0);

      meses.push({
        mes: fecha.toLocaleDateString('es', { month: 'short', year: '2-digit' }),
        usd: Math.round(total * 100) / 100,
      });
    }

    return meses;
  }

  // ---------------------------------------------------------------------------
  // Audit log
  // ---------------------------------------------------------------------------
  async getAuditLog(page: number = 1, limit: number = 50, accion?: string) {
    let query = this.supabase
      .from('audit_log')
      .select('*, users (full_name, email, role)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(limit);

    if (accion) query = query.eq('accion', accion);

    const { data, count } = await query;
    return { data: data ?? [], total: count ?? 0, page };
  }

  // ---------------------------------------------------------------------------
  // Crear rol privilegiado
  // ---------------------------------------------------------------------------
  async crearRolPrivilegiado(adminAuthId: string, dto: CreateRolPrivilegiadoDto) {

    const tempPassword = `Poolsar${randomBytes(9).toString('base64url')}!`;

    let authUser: { auth_id: string };
    try {
      authUser = await this.credentials.create({
        email:       dto.email,
        password:    tempPassword,
        appMetadata: {
          user_role: dto.role,
          ...(dto.organizacionId ? { organizacion_id: dto.organizacionId } : {}),
        },
      });
    } catch (err) {
      if (err instanceof EmailTakenError) throw new Error('El email ya está registrado.');
      throw err;
    }

    const { data: user } = await this.supabase.from('users').insert({
      auth_id: authUser.auth_id,
      email: dto.email.trim().toLowerCase(),
      full_name: dto.fullName,
      role: dto.role,
      account_status: 'activo',
    }).select().single();

    if (!user) {
      await this.credentials.remove(authUser.auth_id);
      throw new Error('Error creando perfil de usuario.');
    }

    if (dto.role === 'agente_policia') {
      await this.supabase.from('agentes_policia').insert({
        user_id: user.id,
        badge_numero: dto.badgeNumero ?? '',
        unidad: dto.unidad ?? '',
      });
    } else if (dto.role === 'moderador') {
      await this.supabase.from('moderadores').insert({ user_id: user.id });
    } else if (dto.role === 'administrador') {
      await this.supabase.from('administradores').insert({ user_id: user.id });
    } else if (dto.role === 'admin_organizacion' && dto.organizacionId) {
      // Vincular el usuario como admin de la organización
      await this.supabase
        .from('organizaciones')
        .update({ admin_user_id: user.id })
        .eq('id', dto.organizacionId);
      // Actualizar app_metadata con organizacion_id para el JWT
      await this.credentials.updateAppMetadata(authUser.auth_id, {
        user_role: 'admin_organizacion',
        organizacion_id: dto.organizacionId,
      });
    }

    await this.supabase.from('audit_log').insert({
      usuario_id: user.id,
      accion: 'crear_rol_privilegiado',
      tabla_afectada: 'users',
      registro_id: user.id,
      datos_despues: { role: dto.role, email: dto.email },
    });

    return {
      message: `Usuario ${dto.role} creado.`,
      userId: user.id,
      tempPassword,
    };
  }

  async getRolesPrivilegiados() {
    const { data } = await this.supabase
      .from('users')
      .select('id, full_name, email, role, account_status, created_at')
      .in('role', ['moderador', 'agente_policia', 'administrador'])
      .order('role')
      .order('full_name');
    return data ?? [];
  }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('Administración')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@RequireRoles('administrador')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) { }

  @Get('metrics')
  @ApiOperation({ summary: 'Métricas generales del sistema' })
  metrics() {
    return this.adminService.getDashboardMetrics();
  }

  @Get('metrics/rides-semana')
  @ApiOperation({ summary: 'Rides completados por día — últimos 7 días' })
  ridesPorDia() {
    return this.adminService.getRidesPorDia();
  }

  @Get('metrics/ingresos-mensuales')
  @ApiOperation({ summary: 'Ingresos en USD por mes — últimos 6 meses' })
  ingresosMensuales() {
    return this.adminService.getIngresosMensuales();
  }

  @Get('audit-log')
  @ApiOperation({ summary: 'Log de auditoría' })
  auditLog(
    @Query('page') page: number = 1,
    @Query('accion') accion?: string,
  ) {
    return this.adminService.getAuditLog(page, 50, accion);
  }

  @Get('roles-privilegiados')
  @ApiOperation({ summary: 'Ver moderadores, agentes y admins' })
  rolesPrivilegiados() {
    return this.adminService.getRolesPrivilegiados();
  }

  @Post('roles-privilegiados')
  @ApiOperation({ summary: 'Crear moderador, agente de policía o admin' })
  crearRolPrivilegiado(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateRolPrivilegiadoDto,
  ) {
    return this.adminService.crearRolPrivilegiado(user.sub, dto);
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    AuthModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({ secret: c.getOrThrow('JWT_SECRET') }),
    }),
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule { }
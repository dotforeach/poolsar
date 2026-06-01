import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.2.0 — Módulo Planes
// Gestión de planes Free/Básico/Pro/B2B.
// Upgrade/downgrade, cobros extra, resumen mensual.
// apps/api/src/modules/planes/planes.module.ts
// =============================================================================
import {
  Controller, Get, Post, Patch, Body,
  Param, UseGuards, HttpCode, HttpStatus,
  Injectable, Logger, NotFoundException,
  BadRequestException, Module,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtModule } from '@nestjs/jwt';

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
type PlanTipo = 'free' | 'basico' | 'pro' | 'equipo' | 'empresa';

export class UpgradePlanDto {
  @IsEnum(['basico', 'pro', 'equipo', 'empresa'])
  plan!: PlanTipo;
}

export class CrearOrganizacionDto {
  @IsString() nombre!: string;
  @IsEnum(['empresa', 'cooperativa', 'universidad']) tipo!: string;
  @IsOptional() @IsString() contactoNombre?: string;
  @IsOptional() @IsString() contactoEmail?: string;
  @IsOptional() @IsString() contactoTelefono?: string;
  @IsEnum(['equipo', 'empresa']) planTipo!: 'equipo' | 'empresa';
}

export class AgregarConductorOrganizacionDto {
  @IsUUID() conductorUserId!: string;
}

// ---------------------------------------------------------------------------
// Mapeo de planes a configuración
// ---------------------------------------------------------------------------
const PLAN_CONFIG: Record<PlanTipo, {
  nombre: string; precioUsd: number; ridesIncluidos: number;
  precioRideExtra: number; prioridadBusqueda: boolean;
  verificacionRapida: boolean;
}> = {
  free: { nombre: 'Free', precioUsd: 0, ridesIncluidos: 8, precioRideExtra: 0.75, prioridadBusqueda: false, verificacionRapida: false },
  basico: { nombre: 'Básico', precioUsd: 8, ridesIncluidos: 30, precioRideExtra: 0, prioridadBusqueda: false, verificacionRapida: true },
  pro: { nombre: 'Pro', precioUsd: 18, ridesIncluidos: 80, precioRideExtra: 0, prioridadBusqueda: true, verificacionRapida: true },
  equipo: { nombre: 'Equipo', precioUsd: 60, ridesIncluidos: 80, precioRideExtra: 0, prioridadBusqueda: true, verificacionRapida: true },
  empresa: { nombre: 'Empresa', precioUsd: 120, ridesIncluidos: 80, precioRideExtra: 0, prioridadBusqueda: true, verificacionRapida: true },
};

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class PlanesService {
  private readonly logger = new Logger(PlanesService.name);
  private readonly supabase: SupabaseRestClient;
  private stripe: any;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
    this.stripe = null; // TODO: migrar a Wompi
  }

  // ---------------------------------------------------------------------------
  // Obtener todos los planes disponibles (público)
  // ---------------------------------------------------------------------------
  async getPlanes() {
    const { data } = await this.supabase
      .from('planes')
      .select('*')
      .eq('activo', true)
      .order('precio_usd', { ascending: true });
    return data ?? [];
  }

  // ---------------------------------------------------------------------------
  // Resumen mensual del conductor (pantalla de ingresos)
  // ---------------------------------------------------------------------------
  async getResumenMensual(conductorAuthId: string) {
    const { data: user } = await this.supabase
      .from('users').select('id').eq('auth_id', conductorAuthId).single();
    if (!user) throw new NotFoundException('Usuario no encontrado.');

    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', user.id).single();
    if (!conductor) throw new NotFoundException('Conductor no encontrado.');

    // Vista resumen_mensual_conductor
    const { data: resumen } = await this.supabase
      .from('resumen_mensual_conductor')
      .select('*')
      .eq('conductor_id', conductor.id)
      .single();

    // Rides extra del mes actual
    const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString().split('T')[0]!;

    const { data: extra } = await this.supabase
      .from('pay_per_ride_log')
      .select('id, ride_id, monto_usd, cobrado, created_at')
      .eq('conductor_id', conductor.id)
      .eq('mes_cobro', inicioMes)
      .order('created_at', { ascending: false });

    return {
      ...(resumen ?? {}),
      ridesExtraDetalle: extra ?? [],
    };
  }

  // ---------------------------------------------------------------------------
  // Upgrade de plan — crea transacción en Wompi
  async upgradePlan(conductorAuthId: string, nuevoPlan: PlanTipo): Promise<{ checkoutUrl: string }> {
    const { data: conductor } = await this.supabase
      .from('conductores')
      .select('id')
      .eq('user_id', (await this.supabase
        .from('users').select('id').eq('auth_id', conductorAuthId).single()
      ).data?.id)
      .single();

    const planConfig = PLAN_CONFIG[nuevoPlan];
    if (!planConfig || planConfig.precioUsd === 0) {
      throw new BadRequestException('No se puede hacer checkout para plan gratuito.');
    }

    const wompiBaseUrl = this.config.getOrThrow('WOMPI_BASE_URL');
    const wompiPubKey = this.config.getOrThrow('WOMPI_PUBLIC_KEY');
    const wompiPrivKey = this.config.getOrThrow('WOMPI_PRIVATE_KEY');

    // 1. Obtener token de aceptación (requerido por Wompi)
    const merchantRes = await fetch(`${wompiBaseUrl}/merchants/${wompiPubKey}`);
    if (!merchantRes.ok) throw new BadRequestException('Error conectando con Wompi.');
    const merchant = await merchantRes.json() as any;
    const acceptanceToken = merchant.data?.presigned_acceptance?.acceptance_token;
    if (!acceptanceToken) throw new BadRequestException('No se pudo obtener token de aceptación de Wompi.');

    // 2. Crear transacción en Wompi
    const reference = `poolsar_${nuevoPlan}_${conductor?.id?.slice(0, 8)}_${Date.now()}`;
    const amountCents = planConfig.precioUsd * 100; // Wompi usa centavos

    const txRes = await fetch(`${wompiBaseUrl}/payment_links`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${wompiPrivKey}`,
      },
      body: JSON.stringify({
        name: `poolsar Plan ${nuevoPlan}`,
        description: `Suscripción mensual Plan ${nuevoPlan} — poolsar`,
        single_use: true,
        currency: 'USD',
        amount_in_cents: amountCents,
        redirect_url: `${this.config.get('WEB_ADMIN_URL', 'http://localhost:3010')}/planes/confirmacion?plan=${nuevoPlan}`,
        customer_data: {
          customer_references: [
            { label: 'conductor_id', is_required: true }
          ]
        },
      }),
    });

    if (!txRes.ok) {
      let errMsg = 'Error creando link de pago en Wompi.';
      try {
        const errData = await txRes.json() as any;
        errMsg = errData?.error?.messages?.join(', ') || errMsg;
      } catch { }
      throw new BadRequestException(errMsg);
    }

    const txData = await txRes.json() as any;
    const checkoutUrl = `https://checkout.wompi.co/l/${txData.data?.id}`;

    return { checkoutUrl };
  }

  // ---------------------------------------------------------------------------
  // Downgrade a Free (cancelar suscripción paga)
  // ---------------------------------------------------------------------------
  async downgradeFree(conductorAuthId: string): Promise<{ message: string }> {
    const { data: user } = await this.supabase
      .from('users').select('id').eq('auth_id', conductorAuthId).single();
    if (!user) throw new NotFoundException('Usuario no encontrado.');

    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', user.id).single();
    if (!conductor) throw new NotFoundException('Conductor no encontrado.');

    const { data: suscripcion } = await this.supabase
      .from('suscripciones')
      .select('id, stripe_subscription_id, plan_tipo')
      .eq('conductor_id', conductor.id)
      .eq('estado', 'activa')
      .single();

    if (!suscripcion) throw new NotFoundException('Sin suscripción activa.');
    if (suscripcion.plan_tipo === 'free') {
      throw new BadRequestException('Ya estás en el plan Free.');
    }

    // Cancelar en Stripe al final del período
    if (suscripcion.stripe_subscription_id) {
      await this.stripe.subscriptions.update(suscripcion.stripe_subscription_id, {
        cancel_at_period_end: true,
      });
    }

    // Registrar en DB (el scheduler lo convertirá a free al vencer)
    await this.supabase
      .from('suscripciones')
      .update({ renovacion_automatica: false })
      .eq('id', suscripcion.id);

    return { message: 'Tu plan se cancelará al final del período. Pasarás al plan Free.' };
  }

  // ---------------------------------------------------------------------------
  // Webhook Stripe para planes (además del webhook de subscriptions existente)
  // ---------------------------------------------------------------------------
  async procesarWebhookPlan(payload: Buffer, signature: string): Promise<void> {
    let event: any;
    try {
      event = this.stripe.webhooks.constructEvent(
        payload,
        signature,
        this.config.getOrThrow('STRIPE_WEBHOOK_SECRET'),
      );
    } catch {
      throw new BadRequestException('Firma del webhook inválida.');
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as any;
      const meta = session.metadata ?? {};
      const conductorId = meta['conductor_id'];
      const planTipo = meta['plan_tipo'] as PlanTipo;

      if (!conductorId || !planTipo) return;

      const planCfg = PLAN_CONFIG[planTipo];
      const hoy = new Date();
      const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);

      // Cancelar suscripción Free actual
      await this.supabase
        .from('suscripciones')
        .update({ estado: 'cancelada' })
        .eq('conductor_id', conductorId)
        .eq('plan_tipo', 'free')
        .eq('estado', 'activa');

      // Crear nueva suscripción del plan contratado
      await this.supabase.from('suscripciones').insert({
        conductor_id: conductorId,
        plan_tipo: planTipo,
        periodo_inicio: hoy.toISOString().split('T')[0],
        periodo_fin: finMes.toISOString().split('T')[0],
        estado: 'activa',
        rides_disponibles: planCfg.ridesIncluidos,
        rides_usados: 0,
        monto: planCfg.precioUsd,
        metodo_pago: 'stripe',
        pago_estado: 'completado',
        stripe_subscription_id: session.subscription as string,
        renovacion_automatica: true,
      });

      this.logger.log(`Plan ${planTipo} activado para conductor ${conductorId}`);
    }
  }

  // ---------------------------------------------------------------------------
  // Organizaciones B2B
  // ---------------------------------------------------------------------------
  async crearOrganizacion(adminAuthId: string, dto: CrearOrganizacionDto) {
    const { data: admin } = await this.supabase
      .from('users').select('id').eq('auth_id', adminAuthId).single();

    const { data, error } = await this.supabase
      .from('organizaciones')
      .insert({
        nombre: dto.nombre,
        tipo: dto.tipo,
        contacto_nombre: dto.contactoNombre ?? null,
        contacto_email: dto.contactoEmail ?? null,
        contacto_telefono: dto.contactoTelefono ?? null,
        plan_tipo: dto.planTipo,
        estado: 'activa',
      })
      .select()
      .single();

    if (error) throw new BadRequestException('Error creando organización.');

    await this.supabase.from('audit_log').insert({
      usuario_id: admin?.id,
      accion: 'crear_organizacion',
      tabla_afectada: 'organizaciones',
      registro_id: data.id,
    });

    return data;
  }

  async getOrganizaciones() {
    const { data } = await this.supabase
      .from('organizaciones')
      .select(`
        *,
        organizacion_conductores (
          conductor_id,
          conductores (
            users (full_name, email)
          )
        )
      `)
      .eq('estado', 'activa')
      .order('created_at', { ascending: false });
    return data ?? [];
  }

  async getMiOrganizacion(authId: string) {
    // Obtener el user_id público del auth_id
    const { data: user } = await this.supabase
      .from('users')
      .select('id')
      .eq('auth_id', authId)
      .single();
    if (!user) throw new NotFoundException('Usuario no encontrado.');

    const { data } = await this.supabase
      .from('organizaciones')
      .select(`
      *,
      organizacion_conductores (
        conductor_id,
        conductores (
          driving_score, rating_promedio, rides_completados_total,
          users (full_name, email, phone, avatar_url)
        )
      )
    `)
      .eq('admin_user_id', user.id)
      .eq('estado', 'activa')
      .single();
    return data;
  }

  async agregarConductorOrganizacion(
    organizacionId: string,
    conductorPublicUserId: string,
  ) {
    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', conductorPublicUserId).single();
    if (!conductor) throw new NotFoundException('Conductor no encontrado.');

    // Verificar que la organización no superó su límite
    const { data: org } = await this.supabase
      .from('organizaciones').select('plan_tipo').eq('id', organizacionId).single();
    if (!org) throw new NotFoundException('Organización no encontrada.');

    const { count } = await this.supabase
      .from('organizacion_conductores')
      .select('id', { count: 'exact', head: true })
      .eq('organizacion_id', organizacionId)
      .eq('activo', true);

    const limite = PLAN_CONFIG[org.plan_tipo as PlanTipo]?.precioUsd === 60 ? 5 : 15;
    if ((count ?? 0) >= limite) {
      throw new BadRequestException(
        `El plan ${org.plan_tipo} permite máximo ${limite} conductores.`
      );
    }

    const { data, error } = await this.supabase
      .from('organizacion_conductores')
      .upsert({ organizacion_id: organizacionId, conductor_id: conductor.id, activo: true })
      .select()
      .single();

    if (error) throw new BadRequestException('Error agregando conductor.');

    // Activar plan Pro para este conductor (financiado por la org)
    await this.supabase.from('suscripciones')
      .update({ estado: 'cancelada' })
      .eq('conductor_id', conductor.id)
      .eq('estado', 'activa');

    const hoy = new Date();
    const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);

    await this.supabase.from('suscripciones').insert({
      conductor_id: conductor.id,
      plan_tipo: 'pro',
      periodo_inicio: hoy.toISOString().split('T')[0],
      periodo_fin: finMes.toISOString().split('T')[0],
      estado: 'activa',
      rides_disponibles: 80,
      rides_usados: 0,
      monto: 0,  // La org paga, el conductor no
      metodo_pago: 'stripe',
      pago_estado: 'completado',
      renovacion_automatica: true,
    });

    return data;
  }

  // ---------------------------------------------------------------------------
  // Cobros pendientes del mes (para el scheduler)
  // ---------------------------------------------------------------------------
  async getCobrosPendientesMes() {
    const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString().split('T')[0]!;

    const { data } = await this.supabase
      .rpc('fn_cobros_pendientes_mes', { p_mes: inicioMes });

    return data ?? [];
  }

  async marcarRideExtraCobrado(conductorId: string, mes: string, paymentIntent: string) {
    await this.supabase
      .from('pay_per_ride_log')
      .update({ cobrado: true, cobrado_en: new Date().toISOString(), stripe_payment_intent: paymentIntent })
      .eq('conductor_id', conductorId)
      .eq('mes_cobro', mes)
      .eq('cobrado', false);
  }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('Planes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('planes')
export class PlanesController {
  constructor(private readonly service: PlanesService) { }

  @Get()
  @ApiOperation({ summary: 'Ver todos los planes disponibles' })
  getPlanes() {
    return this.service.getPlanes();
  }

  @Get('resumen-mensual')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Ver resumen mensual: rides usados, costo, ahorro' })
  resumenMensual(@CurrentUser() user: JwtPayload) {
    return this.service.getResumenMensual(user.sub);
  }

  @Post('upgrade')
  @RequireRoles('conductor')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Iniciar checkout para upgrade de plan' })
  upgrade(@CurrentUser() user: JwtPayload, @Body() dto: UpgradePlanDto) {
    return this.service.upgradePlan(user.sub, dto.plan);
  }

  @Post('downgrade-free')
  @RequireRoles('conductor')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancelar plan y volver a Free al final del período' })
  downgradeFree(@CurrentUser() user: JwtPayload) {
    return this.service.downgradeFree(user.sub);
  }

  // B2B — solo admin

  @Get('mi-organizacion')
  @RequireRoles('admin_organizacion')
  @ApiOperation({ summary: 'Ver datos de mi organización' })
  miOrganizacion(@CurrentUser() user: JwtPayload) {
    return this.service.getMiOrganizacion(user.sub);
  }

  @Get('organizaciones')
  @RequireRoles('administrador')
  @ApiOperation({ summary: 'Ver todas las organizaciones B2B' })
  getOrganizaciones() {
    return this.service.getOrganizaciones();
  }

  @Post('organizaciones')
  @RequireRoles('administrador')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Crear organización B2B (Equipo o Empresa)' })
  crearOrganizacion(@CurrentUser() user: JwtPayload, @Body() dto: CrearOrganizacionDto) {
    return this.service.crearOrganizacion(user.sub, dto);
  }

  @Post('organizaciones/:id/conductores')
  @RequireRoles('administrador')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Agregar conductor a una organización B2B' })
  agregarConductor(
    @Param('id') orgId: string,
    @Body() dto: AgregarConductorOrganizacionDto,
  ) {
    return this.service.agregarConductorOrganizacion(orgId, dto.conductorUserId);
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
      }),
    }),
  ],
  controllers: [PlanesController],
  providers: [PlanesService],
  exports: [PlanesService],
})
export class PlanesModule { }

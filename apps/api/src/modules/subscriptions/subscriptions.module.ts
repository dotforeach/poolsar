import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.2.2 — Módulo Suscripciones con Yappy Panamá
//
// Yappy es el botón de pago de Banco General, con más de 1 millón de usuarios
// en Panamá. Esta es la NUEVA integración (API v2, 2025) que reemplaza al
// legacy descontinuado el 31/dic/2025.
//
// Flujo completo (nueva API):
//   Parte 1 — Obtener token de autenticación del comercio
//     POST https://bt-api.yappy.cloud/v1/auth/token
//     Body: { clientId, clientSecret }
//     → { access_token, token_type, expires_in }
//
//   Parte 2 — Crear la orden de pago
//     POST https://bt-api.yappy.cloud/v1/order
//     Header: Authorization: Bearer <access_token>
//     Body: { total, subtotal, taxes, shipping, discount, orderId,
//             successUrl, failUrl, tel, domain }
//     → { orderUrl }   ← URL a la que redirigir al conductor
//
//   Parte 3 — Recibir notificación de resultado
//     GET <tu-dominio>/api/v1/subscriptions/yappy/callback
//     Query params (de Yappy): orderId, status, confirmationNumber, hash
//     status: "E" Ejecutado | "R" Rechazado | "C" Cancelado
//     Verificar hash con HMAC-SHA256(orderId + status + confirmationNumber, secretKey)
//
// Credenciales necesarias (en .env):
//   YAPPY_CLIENT_ID        → de Yappy Comercial → Métodos de cobro → Botón de pago
//   YAPPY_CLIENT_SECRET    → misma sección, "Generar clave secreta"
//   YAPPY_MERCHANT_URL     → URL de tu sitio (debe coincidir con el registrado en Yappy)
//   SITE_URL               → dominio de la API para construir successUrl / failUrl
//
// Registro: registrate en https://comercial.yappy.com.pa
//   Beta testers: enviar datos a botondepagoyappy@bgeneral.com
// =============================================================================
import {
  Controller, Post, Get, Patch, Body, Query, Param,
  UseGuards, HttpCode, HttpStatus,
  BadRequestException, NotFoundException,
  Injectable, Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsIn } from 'class-validator';
import { createHmac } from 'crypto';
import { JwtAuthGuard, RolesGuard, RequireRoles, JwtPayload, Public } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

// ---------------------------------------------------------------------------
// Constantes de la API de Yappy
// ---------------------------------------------------------------------------
const YAPPY_API_BASE = 'https://bt-api.yappy.cloud/v1';
const TOKEN_TTL_MS = 50 * 60 * 1000;   // tokens duran ~60 min, renovamos a los 50

// ---------------------------------------------------------------------------
// Precios y rides por plan (en dólares, moneda de Panamá)
// ---------------------------------------------------------------------------
const PRECIOS: Record<string, number> = {
  basico: 8.00,
  pro: 18.00,
  equipo: 60.00,
  empresa: 120.00,
};

const RIDES_POR_PLAN: Record<string, number> = {
  basico: 30,
  pro: 80,
  equipo: 80,
  empresa: 80,
};

// ---------------------------------------------------------------------------
// DTO
// ---------------------------------------------------------------------------
export class CrearCheckoutDto {
  @IsString()
  @IsIn(['basico', 'pro', 'equipo', 'empresa'])
  planTipo!: 'basico' | 'pro' | 'equipo' | 'empresa';
}

// ---------------------------------------------------------------------------
// Caché del token de autenticación de Yappy (in-memory, singleton por proceso)
// En producción con múltiples instancias usar Redis para compartir el token.
// ---------------------------------------------------------------------------
let cachedToken: string | null = null;
let tokenExpiresAt = 0;

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  // ---------------------------------------------------------------------------
  // Parte 1: Obtener token de autenticación de Yappy
  // Renueva automáticamente cuando queda menos de 10 minutos de vida.
  // ---------------------------------------------------------------------------
  private async getYappyToken(): Promise<string> {
    const now = Date.now();
    if (cachedToken && now < tokenExpiresAt) return cachedToken;

    const clientId = this.config.getOrThrow<string>('YAPPY_CLIENT_ID');
    const clientSecret = this.config.getOrThrow<string>('YAPPY_CLIENT_SECRET');

    const res = await fetch(`${YAPPY_API_BASE}/auth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId, clientSecret }),
    });

    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Yappy auth error ${res.status}: ${body}`);
      throw new BadRequestException('Error autenticando con Yappy. Verifica YAPPY_CLIENT_ID y YAPPY_CLIENT_SECRET.');
    }

    const data = await res.json() as { access_token: string; expires_in: number };
    cachedToken = data.access_token;
    tokenExpiresAt = now + TOKEN_TTL_MS;

    this.logger.log('Token Yappy renovado.');
    return cachedToken;
  }

  // ---------------------------------------------------------------------------
  // Parte 2: Crear orden de pago en Yappy
  // Devuelve la orderUrl a la que redirigir al conductor.
  // ---------------------------------------------------------------------------
  async crearCheckout(
    conductorAuthId: string,
    planTipo: 'basico' | 'pro' | 'equipo' | 'empresa',
  ): Promise<{ order_url: string; order_id: string }> {
    // Resolver usuario y conductor
    const { data: user } = await this.supabase
      .from('users').select('id, email, phone').eq('auth_id', conductorAuthId).single();
    if (!user) throw new NotFoundException('Usuario no encontrado.');

    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', user.id).single();
    if (!conductor) throw new BadRequestException('Perfil de conductor no encontrado.');

    // Verificar si ya tiene ese plan activo este mes
    const hoy = new Date().toISOString().split('T')[0];
    const { data: activa } = await this.supabase
      .from('suscripciones').select('id, plan_tipo')
      .eq('conductor_id', conductor.id).eq('estado', 'activa')
      .gte('periodo_fin', hoy).single();

    if (activa && activa.plan_tipo === planTipo) {
      throw new BadRequestException(`Ya tienes el plan ${planTipo} activo este mes.`);
    }

    const monto = PRECIOS[planTipo];
    if (!monto) throw new BadRequestException('Plan no válido.');

    // ID único de la orden — conductor_id (8 chars) + plan + timestamp
    const orderId = `${conductor.id.replace(/-/g, '').slice(0, 8)}-${planTipo}-${Date.now()}`;
    const siteUrl = this.config.getOrThrow<string>('SITE_URL');
    const mercUrl = this.config.getOrThrow<string>('YAPPY_MERCHANT_URL');

    // Obtener token de autenticación
    const token = await this.getYappyToken();

    // Crear la orden en Yappy
    const res = await fetch(`${YAPPY_API_BASE}/order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        total: monto,
        subtotal: monto,
        taxes: 0,
        shipping: 0,
        discount: 0,
        orderId,
        successUrl: `${siteUrl}/api/v1/subscriptions/yappy/callback`,
        failUrl: `${siteUrl}/api/v1/subscriptions/yappy/callback`,
        tel: user.phone ?? '',   // teléfono panameño del conductor (opcional)
        domain: mercUrl,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      this.logger.error(`Yappy orden error ${res.status}: ${body}`);
      throw new BadRequestException('Error creando la orden en Yappy. Intenta nuevamente.');
    }

    const data = await res.json() as { orderUrl: string };

    // Registrar el intento de pago pendiente en la DB
    await this.supabase.from('pagos').insert({
      conductor_id: conductor.id,
      referencia: orderId,
      plan_tipo: planTipo,
      monto,
      moneda: 'USD',
      estado: 'pendiente',
      pasarela: 'yappy',
    });

    this.logger.log(`Orden Yappy creada: ${orderId} — plan ${planTipo} — $${monto}`);
    return { order_url: data.orderUrl, order_id: orderId };
  }

  // ---------------------------------------------------------------------------
  // Parte 3: Procesar callback de Yappy
  // Yappy llama al successUrl/failUrl como GET con query params.
  // Verificar el hash antes de activar la suscripción.
  //
  // Hash = HMAC-SHA256(orderId + status + confirmationNumber, YAPPY_CLIENT_SECRET)
  // ---------------------------------------------------------------------------
  async procesarCallback(params: {
    orderId: string;
    status: string;
    confirmationNumber: string;
    hash: string;
  }): Promise<{ ok: boolean; message: string }> {
    const { orderId, status, confirmationNumber, hash } = params;

    // 1. Verificar firma
    const secretKey = this.config.getOrThrow<string>('YAPPY_CLIENT_SECRET');
    const expectedHash = createHmac('sha256', secretKey)
      .update(`${orderId}${status}${confirmationNumber}`)
      .digest('hex');

    if (expectedHash !== hash) {
      this.logger.warn(`Callback Yappy con hash inválido — orderId: ${orderId}`);
      // Devolver 200 a Yappy de todas formas para que no reintente
      return { ok: false, message: 'Hash inválido.' };
    }

    // 2. Buscar el pago pendiente
    const { data: pago } = await this.supabase
      .from('pagos').select('conductor_id, plan_tipo, monto, estado')
      .eq('referencia', orderId).single();

    if (!pago) {
      this.logger.warn(`Callback Yappy sin pago pendiente: ${orderId}`);
      return { ok: false, message: 'Orden no encontrada.' };
    }

    // Si ya fue procesado (reintento de Yappy), ignorar silenciosamente
    if (pago.estado !== 'pendiente') {
      return { ok: true, message: 'Ya procesado.' };
    }

    // 3. Actuar según el status
    switch (status) {
      case 'E':   // Ejecutado — pago completado
        await this.activarSuscripcion(orderId, pago, confirmationNumber);
        break;
      case 'R':   // Rechazado — el usuario no confirmó en 5 minutos
      case 'C':   // Cancelado — el usuario canceló en la app
        await this.supabase
          .from('pagos').update({ estado: status === 'R' ? 'rechazado' : 'cancelado' })
          .eq('referencia', orderId);
        this.logger.log(`Pago ${status === 'R' ? 'rechazado' : 'cancelado'}: ${orderId}`);
        break;
      default:
        this.logger.warn(`Status desconocido de Yappy: ${status} — orderId: ${orderId}`);
    }

    return { ok: true, message: 'Notificación recibida.' };
  }

  private async activarSuscripcion(
    orderId: string,
    pago: { conductor_id: string; plan_tipo: string; monto: number },
    confirmationNumber: string,
  ): Promise<void> {
    const hoy = new Date();
    const finMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
    const rides = RIDES_POR_PLAN[pago.plan_tipo] ?? 30;

    // Desactivar suscripción anterior si existe
    await this.supabase
      .from('suscripciones').update({ estado: 'cancelada' })
      .eq('conductor_id', pago.conductor_id).eq('estado', 'activa');

    // Crear la nueva suscripción
    await this.supabase.from('suscripciones').insert({
      conductor_id: pago.conductor_id,
      plan_tipo: pago.plan_tipo,
      periodo_inicio: hoy.toISOString().split('T')[0],
      periodo_fin: finMes.toISOString().split('T')[0],
      estado: 'activa',
      rides_disponibles: rides,
      rides_usados: 0,
      rides_extra: 0,
      cobro_extra_usd: 0,
      metodo_pago: 'yappy',
      monto: pago.monto,
      pago_estado: 'completado',
      yappy_confirmation: confirmationNumber,
    });

    // Marcar el pago como completado
    await this.supabase
      .from('pagos').update({
        estado: 'completado',
        yappy_confirmation: confirmationNumber,
      }).eq('referencia', orderId);

    this.logger.log(
      `Suscripción ${pago.plan_tipo} activada — conductor: ${pago.conductor_id} — conf: ${confirmationNumber}`,
    );
  }

  // ---------------------------------------------------------------------------
  // Ver suscripción activa del conductor
  // Si no tiene plan de pago activo, devuelve estado Free implícito.
  // ---------------------------------------------------------------------------
  async getMiSuscripcion(conductorAuthId: string) {
    const { data: user } = await this.supabase
      .from('users').select('id').eq('auth_id', conductorAuthId).single();
    if (!user) throw new NotFoundException('Usuario no encontrado.');

    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', user.id).single();
    if (!conductor) throw new NotFoundException('Conductor no encontrado.');

    const hoy = new Date().toISOString().split('T')[0];
    const { data } = await this.supabase
      .from('suscripciones').select('*')
      .eq('conductor_id', conductor.id).gte('periodo_fin', hoy)
      .order('created_at', { ascending: false }).limit(1).single();

    if (!data) {
      return {
        plan_tipo: 'free',
        estado: 'activa',
        rides_disponibles: 8,
        rides_usados: 0,
        rides_extra: 0,
        cobro_extra_usd: 0,
        periodo_inicio: null,
        periodo_fin: null,
        monto: 0,
        metodo_pago: null,
      };
    }

    return data;
  }

  // GET /subscriptions/admin/stats
  async getAdminStats() {
    const [activas, free, basico, pro] = await Promise.all([
      this.supabase.from('suscripciones').select('id', { count: 'exact', head: true }).eq('estado', 'activa'),
      this.supabase.from('suscripciones').select('id', { count: 'exact', head: true }).eq('plan_tipo', 'free').eq('estado', 'activa'),
      this.supabase.from('suscripciones').select('id', { count: 'exact', head: true }).eq('plan_tipo', 'basico').eq('estado', 'activa'),
      this.supabase.from('suscripciones').select('id', { count: 'exact', head: true }).eq('plan_tipo', 'pro').eq('estado', 'activa'),
    ]);
    return {
      activas: activas.count ?? 0,
      free: free.count ?? 0,
      basico: basico.count ?? 0,
      pro: pro.count ?? 0,
    };
  }

  // GET /subscriptions/admin?estado=activa&plan=basico
  async getAdminSuscripciones(estado?: string, plan?: string) {
    let query = this.supabase
      .from('suscripciones')
      .select(`
        *,
        conductores (
          rating_promedio,
          rides_completados_total,
          users ( full_name, email )
        )
      `)
      .order('created_at', { ascending: false })
      .limit(200);

    if (estado) query = query.eq('estado', estado);
    if (plan) query = query.eq('plan_tipo', plan);

    const { data } = await query;
    return data ?? [];
  }

  // PATCH /subscriptions/admin/:id/estado
  async cambiarEstadoSuscripcion(id: string, estado: string) {
    const { data } = await this.supabase
      .from('suscripciones')
      .update({ estado })
      .eq('id', id)
      .select()
      .single();
    return data;
  }

  // PATCH /subscriptions/admin/:id/plan
  async cambiarPlanSuscripcion(id: string, planTipo: string) {
    const ridesMap: Record<string, number> = { free: 10, basico: 60, pro: 150 };
    const { data } = await this.supabase
      .from('suscripciones')
      .update({ plan_tipo: planTipo, rides_disponibles: ridesMap[planTipo] ?? 60 })
      .eq('id', id)
      .select()
      .single();
    return data;
  }

  // GET /subscriptions/admin/pagos
  async getAdminPagos(
    estado?: string, plan?: string,
    desde?: string, hasta?: string,
    page = 1, limit = 20,
  ) {
    let query = this.supabase
      .from('pagos')
      .select(`
        *,
        conductores (
          users ( full_name, email )
        )
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (estado) query = query.eq('estado', estado);
    if (plan) query = query.eq('plan_tipo', plan);
    if (desde) query = query.gte('created_at', desde);
    if (hasta) query = query.lte('created_at', hasta);

    const { data, count } = await query;

    const { data: totales } = await this.supabase
      .from('pagos')
      .select('monto')
      .eq('estado', 'completado');

    const ingresosTotales = (totales ?? []).reduce((s: number, p: { monto: number }) => s + Number(p.monto), 0);

    return { data: data ?? [], total: count ?? 0, ingresosTotales };
  }

}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('Suscripciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly service: SubscriptionsService) { }

  @Get('mi-suscripcion')
  @RequireRoles('conductor')
  @ApiOperation({ summary: 'Ver suscripción activa del conductor' })
  miSuscripcion(@CurrentUser() user: JwtPayload) {
    return this.service.getMiSuscripcion(user.sub);
  }

  @Post('checkout')
  @RequireRoles('conductor')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Crear orden de pago Yappy — devuelve order_url para redirigir al conductor',
  })
  checkout(@CurrentUser() user: JwtPayload, @Body() dto: CrearCheckoutDto) {
    return this.service.crearCheckout(user.sub, dto.planTipo);
  }

  /**
   * GET /api/v1/subscriptions/yappy/callback
   * Yappy llama a esta URL después de que el usuario paga (o cancela).
   * Debe ser pública (sin auth) y registrada en el portal de Yappy Comercial.
   *
   * Query params de Yappy:
   *   orderId, status ("E"|"R"|"C"), confirmationNumber, hash
   */
  @Get('yappy/callback')
  @Public()
  @ApiOperation({ summary: 'Callback de Yappy — uso interno de la pasarela' })
  async yappyCallback(
    @Query('orderId') orderId: string,
    @Query('status') status: string,
    @Query('confirmationNumber') confirmationNumber: string,
    @Query('hash') hash: string,
  ) {
    return this.service.procesarCallback({ orderId, status, confirmationNumber, hash });
  }

    @Get('admin/stats')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('administrador')
  adminStats() {
    return this.service.getAdminStats();
  }
 
  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('administrador')
  adminSuscripciones(
    @Query('estado') estado?: string,
    @Query('plan')   plan?: string,
  ) {
    return this.service.getAdminSuscripciones(estado, plan);
  }
 
  @Patch('admin/:id/estado')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('administrador')
  cambiarEstado(
    @Param('id') id: string,
    @Body('estado') estado: string,
  ) {
    return this.service.cambiarEstadoSuscripcion(id, estado);
  }
 
  @Patch('admin/:id/plan')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('administrador')
  cambiarPlan(
    @Param('id') id: string,
    @Body('planTipo') planTipo: string,
  ) {
    return this.service.cambiarPlanSuscripcion(id, planTipo);
  }
 
  @Get('admin/pagos')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('administrador')
  adminPagos(
    @Query('estado') estado?: string,
    @Query('plan')   plan?: string,
    @Query('desde')  desde?: string,
    @Query('hasta')  hasta?: string,
    @Query('page')   page = 1,
    @Query('limit')  limit = 20,
  ) {
    return this.service.getAdminPagos(estado, plan, desde, hasta, Number(page), Number(limit));
  }

}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { SubscriptionsScheduler } from './subscriptions.scheduler';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({ secret: c.getOrThrow('SUPABASE_JWT_SECRET') }),
    }),
  ],
  controllers: [SubscriptionsController],
  providers: [SubscriptionsService, SubscriptionsScheduler],
  exports: [SubscriptionsService],
})
export class SubscriptionsModule { }

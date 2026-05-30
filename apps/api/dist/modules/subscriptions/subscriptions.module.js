"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var SubscriptionsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionsModule = exports.SubscriptionsController = exports.SubscriptionsService = exports.CrearCheckoutDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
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
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const crypto_1 = require("crypto");
const auth_guard_1 = require("../../common/guards/auth.guard");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
// ---------------------------------------------------------------------------
// Constantes de la API de Yappy
// ---------------------------------------------------------------------------
const YAPPY_API_BASE = 'https://bt-api.yappy.cloud/v1';
const TOKEN_TTL_MS = 50 * 60 * 1000; // tokens duran ~60 min, renovamos a los 50
// ---------------------------------------------------------------------------
// Precios y rides por plan (en dólares, moneda de Panamá)
// ---------------------------------------------------------------------------
const PRECIOS = {
    basico: 8.00,
    pro: 18.00,
    equipo: 60.00,
    empresa: 120.00,
};
const RIDES_POR_PLAN = {
    basico: 30,
    pro: 80,
    equipo: 80,
    empresa: 80,
};
// ---------------------------------------------------------------------------
// DTO
// ---------------------------------------------------------------------------
class CrearCheckoutDto {
}
exports.CrearCheckoutDto = CrearCheckoutDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsIn)(['basico', 'pro', 'equipo', 'empresa']),
    __metadata("design:type", String)
], CrearCheckoutDto.prototype, "planTipo", void 0);
// ---------------------------------------------------------------------------
// Caché del token de autenticación de Yappy (in-memory, singleton por proceso)
// En producción con múltiples instancias usar Redis para compartir el token.
// ---------------------------------------------------------------------------
let cachedToken = null;
let tokenExpiresAt = 0;
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let SubscriptionsService = SubscriptionsService_1 = class SubscriptionsService {
    constructor(config) {
        this.config = config;
        this.logger = new common_1.Logger(SubscriptionsService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
    }
    // ---------------------------------------------------------------------------
    // Parte 1: Obtener token de autenticación de Yappy
    // Renueva automáticamente cuando queda menos de 10 minutos de vida.
    // ---------------------------------------------------------------------------
    async getYappyToken() {
        const now = Date.now();
        if (cachedToken && now < tokenExpiresAt)
            return cachedToken;
        const clientId = this.config.getOrThrow('YAPPY_CLIENT_ID');
        const clientSecret = this.config.getOrThrow('YAPPY_CLIENT_SECRET');
        const res = await fetch(`${YAPPY_API_BASE}/auth/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ clientId, clientSecret }),
        });
        if (!res.ok) {
            const body = await res.text();
            this.logger.error(`Yappy auth error ${res.status}: ${body}`);
            throw new common_1.BadRequestException('Error autenticando con Yappy. Verifica YAPPY_CLIENT_ID y YAPPY_CLIENT_SECRET.');
        }
        const data = await res.json();
        cachedToken = data.access_token;
        tokenExpiresAt = now + TOKEN_TTL_MS;
        this.logger.log('Token Yappy renovado.');
        return cachedToken;
    }
    // ---------------------------------------------------------------------------
    // Parte 2: Crear orden de pago en Yappy
    // Devuelve la orderUrl a la que redirigir al conductor.
    // ---------------------------------------------------------------------------
    async crearCheckout(conductorAuthId, planTipo) {
        // Resolver usuario y conductor
        const { data: user } = await this.supabase
            .from('users').select('id, email, phone').eq('auth_id', conductorAuthId).single();
        if (!user)
            throw new common_1.NotFoundException('Usuario no encontrado.');
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', user.id).single();
        if (!conductor)
            throw new common_1.BadRequestException('Perfil de conductor no encontrado.');
        // Verificar si ya tiene ese plan activo este mes
        const hoy = new Date().toISOString().split('T')[0];
        const { data: activa } = await this.supabase
            .from('suscripciones').select('id, plan_tipo')
            .eq('conductor_id', conductor.id).eq('estado', 'activa')
            .gte('periodo_fin', hoy).single();
        if (activa && activa.plan_tipo === planTipo) {
            throw new common_1.BadRequestException(`Ya tienes el plan ${planTipo} activo este mes.`);
        }
        const monto = PRECIOS[planTipo];
        if (!monto)
            throw new common_1.BadRequestException('Plan no válido.');
        // ID único de la orden — conductor_id (8 chars) + plan + timestamp
        const orderId = `${conductor.id.replace(/-/g, '').slice(0, 8)}-${planTipo}-${Date.now()}`;
        const siteUrl = this.config.getOrThrow('SITE_URL');
        const mercUrl = this.config.getOrThrow('YAPPY_MERCHANT_URL');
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
                tel: user.phone ?? '', // teléfono panameño del conductor (opcional)
                domain: mercUrl,
            }),
        });
        if (!res.ok) {
            const body = await res.text();
            this.logger.error(`Yappy orden error ${res.status}: ${body}`);
            throw new common_1.BadRequestException('Error creando la orden en Yappy. Intenta nuevamente.');
        }
        const data = await res.json();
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
    async procesarCallback(params) {
        const { orderId, status, confirmationNumber, hash } = params;
        // 1. Verificar firma
        const secretKey = this.config.getOrThrow('YAPPY_CLIENT_SECRET');
        const expectedHash = (0, crypto_1.createHmac)('sha256', secretKey)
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
            case 'E': // Ejecutado — pago completado
                await this.activarSuscripcion(orderId, pago, confirmationNumber);
                break;
            case 'R': // Rechazado — el usuario no confirmó en 5 minutos
            case 'C': // Cancelado — el usuario canceló en la app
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
    async activarSuscripcion(orderId, pago, confirmationNumber) {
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
        this.logger.log(`Suscripción ${pago.plan_tipo} activada — conductor: ${pago.conductor_id} — conf: ${confirmationNumber}`);
    }
    // ---------------------------------------------------------------------------
    // Ver suscripción activa del conductor
    // Si no tiene plan de pago activo, devuelve estado Free implícito.
    // ---------------------------------------------------------------------------
    async getMiSuscripcion(conductorAuthId) {
        const { data: user } = await this.supabase
            .from('users').select('id').eq('auth_id', conductorAuthId).single();
        if (!user)
            throw new common_1.NotFoundException('Usuario no encontrado.');
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', user.id).single();
        if (!conductor)
            throw new common_1.NotFoundException('Conductor no encontrado.');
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
};
exports.SubscriptionsService = SubscriptionsService;
exports.SubscriptionsService = SubscriptionsService = SubscriptionsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], SubscriptionsService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let SubscriptionsController = class SubscriptionsController {
    constructor(service) {
        this.service = service;
    }
    miSuscripcion(user) {
        return this.service.getMiSuscripcion(user.sub);
    }
    checkout(user, dto) {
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
    async yappyCallback(orderId, status, confirmationNumber, hash) {
        return this.service.procesarCallback({ orderId, status, confirmationNumber, hash });
    }
};
exports.SubscriptionsController = SubscriptionsController;
__decorate([
    (0, common_1.Get)('mi-suscripcion'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver suscripción activa del conductor' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SubscriptionsController.prototype, "miSuscripcion", null);
__decorate([
    (0, common_1.Post)('checkout'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({
        summary: 'Crear orden de pago Yappy — devuelve order_url para redirigir al conductor',
    }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CrearCheckoutDto]),
    __metadata("design:returntype", void 0)
], SubscriptionsController.prototype, "checkout", null);
__decorate([
    (0, common_1.Get)('yappy/callback'),
    (0, auth_guard_1.Public)(),
    (0, swagger_1.ApiOperation)({ summary: 'Callback de Yappy — uso interno de la pasarela' }),
    __param(0, (0, common_1.Query)('orderId')),
    __param(1, (0, common_1.Query)('status')),
    __param(2, (0, common_1.Query)('confirmationNumber')),
    __param(3, (0, common_1.Query)('hash')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], SubscriptionsController.prototype, "yappyCallback", null);
exports.SubscriptionsController = SubscriptionsController = __decorate([
    (0, swagger_1.ApiTags)('Suscripciones'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, common_1.Controller)('subscriptions'),
    __metadata("design:paramtypes", [SubscriptionsService])
], SubscriptionsController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_2 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const subscriptions_scheduler_1 = require("./subscriptions.scheduler");
let SubscriptionsModule = class SubscriptionsModule {
};
exports.SubscriptionsModule = SubscriptionsModule;
exports.SubscriptionsModule = SubscriptionsModule = __decorate([
    (0, common_2.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (c) => ({ secret: c.getOrThrow('SUPABASE_JWT_SECRET') }),
            }),
        ],
        controllers: [SubscriptionsController],
        providers: [SubscriptionsService, subscriptions_scheduler_1.SubscriptionsScheduler],
        exports: [SubscriptionsService],
    })
], SubscriptionsModule);
//# sourceMappingURL=subscriptions.module.js.map
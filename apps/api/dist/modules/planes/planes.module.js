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
var PlanesService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PlanesModule = exports.PlanesController = exports.PlanesService = exports.AgregarConductorOrganizacionDto = exports.CrearOrganizacionDto = exports.UpgradePlanDto = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.2.0 — Módulo Planes
// Gestión de planes Free/Básico/Pro/B2B.
// Upgrade/downgrade, cobros extra, resumen mensual.
// apps/api/src/modules/planes/planes.module.ts
// =============================================================================
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const auth_guard_1 = require("../../common/guards/auth.guard");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const jwt_1 = require("@nestjs/jwt");
class UpgradePlanDto {
}
exports.UpgradePlanDto = UpgradePlanDto;
__decorate([
    (0, class_validator_1.IsEnum)(['basico', 'pro', 'equipo', 'empresa']),
    __metadata("design:type", String)
], UpgradePlanDto.prototype, "plan", void 0);
class CrearOrganizacionDto {
}
exports.CrearOrganizacionDto = CrearOrganizacionDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearOrganizacionDto.prototype, "nombre", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(['empresa', 'cooperativa', 'universidad']),
    __metadata("design:type", String)
], CrearOrganizacionDto.prototype, "tipo", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearOrganizacionDto.prototype, "contactoNombre", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearOrganizacionDto.prototype, "contactoEmail", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CrearOrganizacionDto.prototype, "contactoTelefono", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(['equipo', 'empresa']),
    __metadata("design:type", String)
], CrearOrganizacionDto.prototype, "planTipo", void 0);
class AgregarConductorOrganizacionDto {
}
exports.AgregarConductorOrganizacionDto = AgregarConductorOrganizacionDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], AgregarConductorOrganizacionDto.prototype, "conductorUserId", void 0);
// ---------------------------------------------------------------------------
// Mapeo de planes a configuración
// ---------------------------------------------------------------------------
const PLAN_CONFIG = {
    free: { nombre: 'Free', precioUsd: 0, ridesIncluidos: 8, precioRideExtra: 0.75, prioridadBusqueda: false, verificacionRapida: false },
    basico: { nombre: 'Básico', precioUsd: 8, ridesIncluidos: 30, precioRideExtra: 0, prioridadBusqueda: false, verificacionRapida: true },
    pro: { nombre: 'Pro', precioUsd: 18, ridesIncluidos: 80, precioRideExtra: 0, prioridadBusqueda: true, verificacionRapida: true },
    equipo: { nombre: 'Equipo', precioUsd: 60, ridesIncluidos: 80, precioRideExtra: 0, prioridadBusqueda: true, verificacionRapida: true },
    empresa: { nombre: 'Empresa', precioUsd: 120, ridesIncluidos: 80, precioRideExtra: 0, prioridadBusqueda: true, verificacionRapida: true },
};
// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
let PlanesService = PlanesService_1 = class PlanesService {
    constructor(config) {
        this.config = config;
        this.logger = new common_1.Logger(PlanesService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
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
    async getResumenMensual(conductorAuthId) {
        const { data: user } = await this.supabase
            .from('users').select('id').eq('auth_id', conductorAuthId).single();
        if (!user)
            throw new common_1.NotFoundException('Usuario no encontrado.');
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', user.id).single();
        if (!conductor)
            throw new common_1.NotFoundException('Conductor no encontrado.');
        // Vista resumen_mensual_conductor
        const { data: resumen } = await this.supabase
            .from('resumen_mensual_conductor')
            .select('*')
            .eq('conductor_id', conductor.id)
            .single();
        // Rides extra del mes actual
        const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
            .toISOString().split('T')[0];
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
    async upgradePlan(conductorAuthId, nuevoPlan) {
        const { data: conductor } = await this.supabase
            .from('conductores')
            .select('id')
            .eq('user_id', (await this.supabase
            .from('users').select('id').eq('auth_id', conductorAuthId).single()).data?.id)
            .single();
        const planConfig = PLAN_CONFIG[nuevoPlan];
        if (!planConfig || planConfig.precioUsd === 0) {
            throw new common_1.BadRequestException('No se puede hacer checkout para plan gratuito.');
        }
        const wompiBaseUrl = this.config.getOrThrow('WOMPI_BASE_URL');
        const wompiPubKey = this.config.getOrThrow('WOMPI_PUBLIC_KEY');
        const wompiPrivKey = this.config.getOrThrow('WOMPI_PRIVATE_KEY');
        // 1. Obtener token de aceptación (requerido por Wompi)
        const merchantRes = await fetch(`${wompiBaseUrl}/merchants/${wompiPubKey}`);
        if (!merchantRes.ok)
            throw new common_1.BadRequestException('Error conectando con Wompi.');
        const merchant = await merchantRes.json();
        const acceptanceToken = merchant.data?.presigned_acceptance?.acceptance_token;
        if (!acceptanceToken)
            throw new common_1.BadRequestException('No se pudo obtener token de aceptación de Wompi.');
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
                const errData = await txRes.json();
                errMsg = errData?.error?.messages?.join(', ') || errMsg;
            }
            catch { }
            throw new common_1.BadRequestException(errMsg);
        }
        const txData = await txRes.json();
        const checkoutUrl = `https://checkout.wompi.co/l/${txData.data?.id}`;
        return { checkoutUrl };
    }
    // ---------------------------------------------------------------------------
    // Downgrade a Free (cancelar suscripción paga)
    // ---------------------------------------------------------------------------
    async downgradeFree(conductorAuthId) {
        const { data: user } = await this.supabase
            .from('users').select('id').eq('auth_id', conductorAuthId).single();
        if (!user)
            throw new common_1.NotFoundException('Usuario no encontrado.');
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', user.id).single();
        if (!conductor)
            throw new common_1.NotFoundException('Conductor no encontrado.');
        const { data: suscripcion } = await this.supabase
            .from('suscripciones')
            .select('id, stripe_subscription_id, plan_tipo')
            .eq('conductor_id', conductor.id)
            .eq('estado', 'activa')
            .single();
        if (!suscripcion)
            throw new common_1.NotFoundException('Sin suscripción activa.');
        if (suscripcion.plan_tipo === 'free') {
            throw new common_1.BadRequestException('Ya estás en el plan Free.');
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
    async procesarWebhookPlan(payload, signature) {
        let event;
        try {
            event = this.stripe.webhooks.constructEvent(payload, signature, this.config.getOrThrow('STRIPE_WEBHOOK_SECRET'));
        }
        catch {
            throw new common_1.BadRequestException('Firma del webhook inválida.');
        }
        if (event.type === 'checkout.session.completed') {
            const session = event.data.object;
            const meta = session.metadata ?? {};
            const conductorId = meta['conductor_id'];
            const planTipo = meta['plan_tipo'];
            if (!conductorId || !planTipo)
                return;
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
                stripe_subscription_id: session.subscription,
                renovacion_automatica: true,
            });
            this.logger.log(`Plan ${planTipo} activado para conductor ${conductorId}`);
        }
    }
    // ---------------------------------------------------------------------------
    // Organizaciones B2B
    // ---------------------------------------------------------------------------
    async crearOrganizacion(adminAuthId, dto) {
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
        if (error)
            throw new common_1.BadRequestException('Error creando organización.');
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
    async agregarConductorOrganizacion(organizacionId, conductorPublicUserId) {
        const { data: conductor } = await this.supabase
            .from('conductores').select('id').eq('user_id', conductorPublicUserId).single();
        if (!conductor)
            throw new common_1.NotFoundException('Conductor no encontrado.');
        // Verificar que la organización no superó su límite
        const { data: org } = await this.supabase
            .from('organizaciones').select('plan_tipo').eq('id', organizacionId).single();
        if (!org)
            throw new common_1.NotFoundException('Organización no encontrada.');
        const { count } = await this.supabase
            .from('organizacion_conductores')
            .select('id', { count: 'exact', head: true })
            .eq('organizacion_id', organizacionId)
            .eq('activo', true);
        const limite = PLAN_CONFIG[org.plan_tipo]?.precioUsd === 60 ? 5 : 15;
        if ((count ?? 0) >= limite) {
            throw new common_1.BadRequestException(`El plan ${org.plan_tipo} permite máximo ${limite} conductores.`);
        }
        const { data, error } = await this.supabase
            .from('organizacion_conductores')
            .upsert({ organizacion_id: organizacionId, conductor_id: conductor.id, activo: true })
            .select()
            .single();
        if (error)
            throw new common_1.BadRequestException('Error agregando conductor.');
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
            monto: 0, // La org paga, el conductor no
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
            .toISOString().split('T')[0];
        const { data } = await this.supabase
            .rpc('fn_cobros_pendientes_mes', { p_mes: inicioMes });
        return data ?? [];
    }
    async marcarRideExtraCobrado(conductorId, mes, paymentIntent) {
        await this.supabase
            .from('pay_per_ride_log')
            .update({ cobrado: true, cobrado_en: new Date().toISOString(), stripe_payment_intent: paymentIntent })
            .eq('conductor_id', conductorId)
            .eq('mes_cobro', mes)
            .eq('cobrado', false);
    }
};
exports.PlanesService = PlanesService;
exports.PlanesService = PlanesService = PlanesService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], PlanesService);
// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
let PlanesController = class PlanesController {
    constructor(service) {
        this.service = service;
    }
    getPlanes() {
        return this.service.getPlanes();
    }
    resumenMensual(user) {
        return this.service.getResumenMensual(user.sub);
    }
    upgrade(user, dto) {
        return this.service.upgradePlan(user.sub, dto.plan);
    }
    downgradeFree(user) {
        return this.service.downgradeFree(user.sub);
    }
    // B2B — solo admin
    getOrganizaciones() {
        return this.service.getOrganizaciones();
    }
    crearOrganizacion(user, dto) {
        return this.service.crearOrganizacion(user.sub, dto);
    }
    agregarConductor(orgId, dto) {
        return this.service.agregarConductorOrganizacion(orgId, dto.conductorUserId);
    }
};
exports.PlanesController = PlanesController;
__decorate([
    (0, common_1.Get)(),
    (0, swagger_1.ApiOperation)({ summary: 'Ver todos los planes disponibles' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PlanesController.prototype, "getPlanes", null);
__decorate([
    (0, common_1.Get)('resumen-mensual'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver resumen mensual: rides usados, costo, ahorro' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PlanesController.prototype, "resumenMensual", null);
__decorate([
    (0, common_1.Post)('upgrade'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Iniciar checkout para upgrade de plan' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, UpgradePlanDto]),
    __metadata("design:returntype", void 0)
], PlanesController.prototype, "upgrade", null);
__decorate([
    (0, common_1.Post)('downgrade-free'),
    (0, auth_guard_1.RequireRoles)('conductor'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, swagger_1.ApiOperation)({ summary: 'Cancelar plan y volver a Free al final del período' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PlanesController.prototype, "downgradeFree", null);
__decorate([
    (0, common_1.Get)('organizaciones'),
    (0, auth_guard_1.RequireRoles)('administrador'),
    (0, swagger_1.ApiOperation)({ summary: 'Ver todas las organizaciones B2B' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PlanesController.prototype, "getOrganizaciones", null);
__decorate([
    (0, common_1.Post)('organizaciones'),
    (0, auth_guard_1.RequireRoles)('administrador'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Crear organización B2B (Equipo o Empresa)' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, CrearOrganizacionDto]),
    __metadata("design:returntype", void 0)
], PlanesController.prototype, "crearOrganizacion", null);
__decorate([
    (0, common_1.Post)('organizaciones/:id/conductores'),
    (0, auth_guard_1.RequireRoles)('administrador'),
    (0, common_1.HttpCode)(common_1.HttpStatus.CREATED),
    (0, swagger_1.ApiOperation)({ summary: 'Agregar conductor a una organización B2B' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, AgregarConductorOrganizacionDto]),
    __metadata("design:returntype", void 0)
], PlanesController.prototype, "agregarConductor", null);
exports.PlanesController = PlanesController = __decorate([
    (0, swagger_1.ApiTags)('Planes'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(auth_guard_1.JwtAuthGuard, auth_guard_1.RolesGuard),
    (0, common_1.Controller)('planes'),
    __metadata("design:paramtypes", [PlanesService])
], PlanesController);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
let PlanesModule = class PlanesModule {
};
exports.PlanesModule = PlanesModule;
exports.PlanesModule = PlanesModule = __decorate([
    (0, common_1.Module)({
        imports: [
            jwt_1.JwtModule.registerAsync({
                inject: [config_1.ConfigService],
                useFactory: (c) => ({
                    secret: c.getOrThrow('SUPABASE_JWT_SECRET'),
                }),
            }),
        ],
        controllers: [PlanesController],
        providers: [PlanesService],
        exports: [PlanesService],
    })
], PlanesModule);
//# sourceMappingURL=planes.module.js.map
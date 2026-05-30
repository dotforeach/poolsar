"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var NotificationsService_1, SosNotificationProcessor_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationsModule = exports.SosNotificationProcessor = exports.NotificationsService = void 0;
const supabase_rest_client_1 = require("../../common/supabase-rest.client");
// =============================================================================
// poolsar v0.1.0  Módulo Notifications
// Push (Ntfy), Email (Resend), SMS (BulkSMS para SOS).
// Procesado asíncrono via BullMQ para no bloquear el request.
// =============================================================================
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const bull_1 = require("@nestjs/bull");
const bullmq_1 = require("bullmq");
const resend_1 = require("resend");
// ---------------------------------------------------------------------------
// Service principal
// ---------------------------------------------------------------------------
let NotificationsService = NotificationsService_1 = class NotificationsService {
    constructor(config) {
        this.config = config;
        this.logger = new common_1.Logger(NotificationsService_1.name);
        this.supabase = new supabase_rest_client_1.SupabaseRestClient(this.config);
        this.resend = new resend_1.Resend(this.config.getOrThrow('RESEND_API_KEY'));
    }
    /**
     * Enviar push notification via Ntfy (self-hosted).
     * El celular del usuario se suscribe al topic personal: poolsar-{userId}
     */
    async enviarPush(userId, titulo, cuerpo, datos, urgente = false) {
        const { data: user } = await this.supabase
            .from('users')
            .select('push_token')
            .eq('id', userId)
            .single();
        const ntfyUrl = this.config.getOrThrow('NTFY_URL');
        const topic = `poolsar-${userId.replace(/-/g, '')}`;
        const headers = {
            'Title': Buffer.from(titulo, 'utf8').toString('latin1').replace(/[^\x20-\x7E]/g, '?'),
            'Content-Type': 'text/plain',
        };
        if (urgente) {
            headers['Priority'] = 'urgent';
            headers['Tags'] = 'rotating_light';
        }
        if (datos) {
            headers['X-Attach'] = JSON.stringify(datos);
        }
        try {
            await fetch(`${ntfyUrl}/${topic}`, {
                method: 'POST',
                headers,
                body: cuerpo,
            });
            // Guardar notificación en DB
            await this.supabase.from('notificaciones').insert({
                user_id: userId,
                tipo: datos?.['tipo'] ?? 'ride_solicitud',
                titulo,
                cuerpo,
                datos: datos ?? null,
                push_enviada: true,
                push_enviada_en: new Date().toISOString(),
            });
        }
        catch (err) {
            this.logger.error(`Error enviando push a ${userId}:`, err);
        }
    }
    /**
     * Enviar SMS de emergencia via BulkSMS.
     * Solo se usa para el SOS  mensajes críticos de seguridad.
     */
    async enviarSmsSos(telefono, nombreAfectado, lat, lng, vehiculoPlaca) {
        const mapsLink = `https://maps.openstreetmap.org/?mlat=${lat}&mlon=${lng}`;
        const vehiculoStr = vehiculoPlaca ? ` Vehículo: ${vehiculoPlaca}.` : '';
        const mensaje = ` ALERTA SOS poolsar\n${nombreAfectado} necesita ayuda.${vehiculoStr}\nUbicación: ${mapsLink}`;
        const token = this.config.get('BULKSMS_TOKEN');
        const desde = this.config.get('BULKSMS_FROM_NUMBER', 'poolsar');
        if (!token) {
            this.logger.warn('BULKSMS_TOKEN no configurado. SMS no enviado.');
            return;
        }
        try {
            const response = await fetch('https://api.bulksms.com/v1/messages', {
                method: 'POST',
                headers: {
                    'Authorization': `Basic ${Buffer.from(token).toString('base64')}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    to: telefono,
                    body: mensaje,
                    from: desde,
                }),
            });
            if (!response.ok) {
                this.logger.error('Error BulkSMS:', await response.text());
            }
            else {
                this.logger.warn(`SMS SOS enviado a ${telefono.slice(0, 4)}****`);
            }
        }
        catch (err) {
            this.logger.error('Error enviando SMS SOS:', err);
        }
    }
    /**
     * Enviar email transaccional via Resend.
     * Verificación de cuenta, alerta de documentos por vencer, etc.
     */
    async enviarEmail(to, subject, html) {
        const from = this.config.get('RESEND_FROM_EMAIL', 'noreply@poolsar.app');
        try {
            await this.resend.emails.send({ from, to, subject, html });
        }
        catch (err) {
            this.logger.error(`Error enviando email a ${to}:`, err);
        }
    }
    /**
     * Notificar a todos los agentes de policía activos de un nuevo SOS.
     * Llama a Ntfy con topic global 'poolsar-sos-dashboard'.
     */
    async notificarAgentesSos(sosId, nombreAfectado, lat, lng) {
        const ntfyUrl = this.config.getOrThrow('NTFY_URL');
        const topic = this.config.get('NTFY_TOPIC_SOS', 'poolsar-sos');
        await fetch(`${ntfyUrl}/${topic}`, {
            method: 'POST',
            headers: {
                'Title': ` SOS ACTIVO  ${nombreAfectado}`,
                'Priority': 'urgent',
                'Tags': 'rotating_light,police_car',
                'Click': `${this.config.get('SITE_URL', 'http://localhost:3000')}/dashboard/sos/${sosId}`,
            },
            body: `Nueva alerta SOS de ${nombreAfectado}\nCoordenadas: ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        });
    }
    /**
     * Notificar al contacto de emergencia del usuario via SMS.
     */
    async notificarContactoEmergencia(userId, mensaje) {
        const { data: contacto } = await this.supabase
            .from('contactos_emergencia')
            .select('telefono, nombre')
            .eq('user_id', userId)
            .eq('es_principal', true)
            .single();
        if (!contacto)
            return;
        await this.enviarSmsSos(contacto.telefono, mensaje, 0, 0);
        this.logger.log(`Contacto de emergencia notificado: ${contacto.nombre}`);
    }
    // Emails de sistema
    async emailBienvenida(email, nombre) {
        await this.enviarEmail(email, '¡Bienvenido a poolsar!', `<h1>Hola ${nombre}</h1>
       <p>Tu cuenta ha sido creada exitosamente.</p>
       <p>Para comenzar a usar poolsar, completa tu perfil y sube tus documentos de identidad.</p>`);
    }
    async emailDocumentoVencePronto(email, nombre, tipo, dias) {
        await this.enviarEmail(email, `Documento por vencer  ${tipo}`, `<h2>Hola ${nombre}</h2>
       <p>Tu <strong>${tipo}</strong> vence en <strong>${dias} días</strong>.</p>
       <p>Actualiza el documento en tu perfil para seguir usando poolsar.</p>`);
    }
};
exports.NotificationsService = NotificationsService;
exports.NotificationsService = NotificationsService = NotificationsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], NotificationsService);
// ---------------------------------------------------------------------------
// Processor: cola SOS  procesado asíncrono de notificaciones de emergencia
// ---------------------------------------------------------------------------
let SosNotificationProcessor = SosNotificationProcessor_1 = class SosNotificationProcessor {
    constructor(notificationsService, config) {
        this.notificationsService = notificationsService;
        this.config = config;
        this.logger = new common_1.Logger(SosNotificationProcessor_1.name);
    }
    async procesarNotificacionSos(job) {
        const { sosId, userId, lat, lng, nombreAfectado, telefono } = job.data;
        this.logger.warn(`Procesando notificaciones SOS: ${sosId}`);
        // 1. Notificar a todos los agentes activos via Ntfy
        await this.notificationsService.notificarAgentesSos(sosId, nombreAfectado, lat, lng);
        // 2. SMS al contacto de emergencia del usuario
        await this.notificationsService.notificarContactoEmergencia(userId, nombreAfectado);
        // 3. SMS directo al teléfono del afectado (confirmación que la alerta fue enviada)
        if (telefono) {
            await this.notificationsService.enviarSmsSos(telefono, nombreAfectado, lat, lng);
            // Push a todos los agentes de policía activos
            const ntfyUrl = this.notificationsService['config'].getOrThrow('NTFY_URL');
            await fetch(`${ntfyUrl}/poolsar-sos`, {
                method: 'POST',
                headers: {
                    'Title': 'ALERTA SOS - poolsar',
                    'Priority': 'urgent',
                    'Tags': 'rotating_light,sos',
                    'Content-Type': 'text/plain',
                },
                body: `${nombreAfectado} necesita ayuda. Lat: ${lat}, Lng: ${lng}`,
            }).catch((e) => this.logger.error('Error push SOS:', e));
        }
        // 4. Marcar en DB que el contacto fue notificado
        const { createClient: createSupa } = await Promise.resolve().then(() => __importStar(require('@supabase/supabase-js')));
        const supabase = createSupa(this.config.getOrThrow('SUPABASE_REST_URL'), this.config.getOrThrow('SERVICE_ROLE_KEY'));
        await supabase
            .from('sos_alertas')
            .update({
            contacto_notificado: true,
            contacto_notificado_en: new Date().toISOString(),
            sms_enviado: true,
            sms_enviado_en: new Date().toISOString(),
        })
            .eq('id', sosId);
        this.logger.warn(`Notificaciones SOS completadas: ${sosId}`);
    }
};
exports.SosNotificationProcessor = SosNotificationProcessor;
__decorate([
    (0, bull_1.Process)('notify-sos'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [bullmq_1.Job]),
    __metadata("design:returntype", Promise)
], SosNotificationProcessor.prototype, "procesarNotificacionSos", null);
exports.SosNotificationProcessor = SosNotificationProcessor = SosNotificationProcessor_1 = __decorate([
    (0, bull_1.Processor)('sos-notifications'),
    __metadata("design:paramtypes", [NotificationsService,
        config_1.ConfigService])
], SosNotificationProcessor);
// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
const common_2 = require("@nestjs/common");
const bull_2 = require("@nestjs/bull");
let NotificationsModule = class NotificationsModule {
};
exports.NotificationsModule = NotificationsModule;
exports.NotificationsModule = NotificationsModule = __decorate([
    (0, common_2.Module)({
        imports: [
            bull_2.BullModule.registerQueue({ name: 'sos-notifications' }),
            bull_2.BullModule.registerQueue({ name: 'email-notifications' }),
        ],
        providers: [NotificationsService, SosNotificationProcessor],
        exports: [NotificationsService],
    })
], NotificationsModule);
//# sourceMappingURL=notifications.module.js.map
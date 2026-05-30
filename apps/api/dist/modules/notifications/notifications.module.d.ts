import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
interface SosNotificationJob {
    sosId: string;
    userId: string;
    lat: number;
    lng: number;
    nombreAfectado: string;
    telefono: string | null;
}
export declare class NotificationsService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    private readonly resend;
    constructor(config: ConfigService);
    /**
     * Enviar push notification via Ntfy (self-hosted).
     * El celular del usuario se suscribe al topic personal: poolsar-{userId}
     */
    enviarPush(userId: string, titulo: string, cuerpo: string, datos?: Record<string, unknown>, urgente?: boolean): Promise<void>;
    /**
     * Enviar SMS de emergencia via BulkSMS.
     * Solo se usa para el SOS  mensajes críticos de seguridad.
     */
    enviarSmsSos(telefono: string, nombreAfectado: string, lat: number, lng: number, vehiculoPlaca?: string): Promise<void>;
    /**
     * Enviar email transaccional via Resend.
     * Verificación de cuenta, alerta de documentos por vencer, etc.
     */
    enviarEmail(to: string, subject: string, html: string): Promise<void>;
    /**
     * Notificar a todos los agentes de policía activos de un nuevo SOS.
     * Llama a Ntfy con topic global 'poolsar-sos-dashboard'.
     */
    notificarAgentesSos(sosId: string, nombreAfectado: string, lat: number, lng: number): Promise<void>;
    /**
     * Notificar al contacto de emergencia del usuario via SMS.
     */
    notificarContactoEmergencia(userId: string, mensaje: string): Promise<void>;
    emailBienvenida(email: string, nombre: string): Promise<void>;
    emailDocumentoVencePronto(email: string, nombre: string, tipo: string, dias: number): Promise<void>;
}
export declare class SosNotificationProcessor {
    private readonly notificationsService;
    private readonly config;
    private readonly logger;
    constructor(notificationsService: NotificationsService, config: ConfigService);
    procesarNotificacionSos(job: Job<SosNotificationJob>): Promise<void>;
}
export declare class NotificationsModule {
}
export {};

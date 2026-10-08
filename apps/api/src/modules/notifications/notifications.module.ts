import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0  Módulo Notifications
// Push (Ntfy), Email (Resend), SMS (BulkSMS para SOS).
// Procesado asíncrono via BullMQ para no bloquear el request.
// =============================================================================
import {
  Controller, Get, Patch, Post, Param, Query, UseGuards, HttpCode, HttpStatus,
  Injectable, Logger, NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { JwtAuthGuard, RolesGuard, JwtPayload } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ConfigService }         from '@nestjs/config';
import { Processor, Process }    from '@nestjs/bull';
import { Job }                   from 'bullmq';
import { Resend }                from 'resend';

// ---------------------------------------------------------------------------
// Tipos de jobs en la cola
// ---------------------------------------------------------------------------
interface SosNotificationJob {
  sosId:          string;
  userId:         string;
  lat:            number;
  lng:            number;
  nombreAfectado: string;
  telefono:       string | null;
}

interface PushNotificationJob {
  userId:   string;
  titulo:   string;
  cuerpo:   string;
  datos?:   Record<string, unknown>;
  tipo:     string;
}

interface EmailNotificationJob {
  to:       string;
  subject:  string;
  html:     string;
  userId?:  string;
}

// ---------------------------------------------------------------------------
// Service principal
// ---------------------------------------------------------------------------
@Injectable()
export class NotificationsService {
  private readonly logger   = new Logger(NotificationsService.name);
  private readonly supabase: SupabaseRestClient;
  private readonly resend:   Resend;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
    this.resend = new Resend(this.config.getOrThrow('RESEND_API_KEY'));
  }

  /**
   * Enviar push notification via Ntfy (self-hosted).
   * El celular del usuario se suscribe al topic personal: poolsar-{userId}
   */
  async enviarPush(
    userId:  string,
    titulo:  string,
    cuerpo:  string,
    datos?:  Record<string, unknown>,
    urgente: boolean = false,
  ): Promise<void> {
    const { data: user } = await this.supabase
      .from('users')
      .select('push_token')
      .eq('id', userId)
      .single();

    const ntfyUrl  = this.config.getOrThrow('NTFY_URL');
    const topic    = `poolsar-${userId.replace(/-/g, '')}`;

    const headers: Record<string, string> = {
      'Title':   Buffer.from(titulo, 'utf8').toString('latin1').replace(/[^\x20-\x7E]/g, '?'),
      'Content-Type': 'text/plain',
    };

    if (urgente) {
      headers['Priority'] = 'urgent';
      headers['Tags']     = 'rotating_light';
    }

    if (datos) {
      headers['X-Attach'] = JSON.stringify(datos);
    }

    try {
      await fetch(`${ntfyUrl}/${topic}`, {
        method:  'POST',
        headers,
        body:    cuerpo,
      });

      // Guardar notificación en DB
      await this.supabase.from('notificaciones').insert({
        user_id:       userId,
        tipo:          datos?.['tipo'] ?? 'ride_solicitud',
        titulo,
        cuerpo,
        datos:         datos ?? null,
        push_enviada:  true,
        push_enviada_en: new Date().toISOString(),
      });
    } catch (err) {
      this.logger.error(`Error enviando push a ${userId}:`, err);
    }
  }

  /**
   * Enviar SMS de emergencia via BulkSMS.
   * Solo se usa para el SOS  mensajes críticos de seguridad.
   */
  async enviarSmsSos(
    telefono:       string,
    nombreAfectado: string,
    lat:            number,
    lng:            number,
    vehiculoPlaca?: string,
  ): Promise<void> {
    const mapsLink   = `https://maps.openstreetmap.org/?mlat=${lat}&mlon=${lng}`;
    const vehiculoStr = vehiculoPlaca ? ` Vehículo: ${vehiculoPlaca}.` : '';
    const mensaje     = ` ALERTA SOS poolsar\n${nombreAfectado} necesita ayuda.${vehiculoStr}\nUbicación: ${mapsLink}`;

    const token  = this.config.get('BULKSMS_TOKEN');
    const desde  = this.config.get('BULKSMS_FROM_NUMBER', 'poolsar');

    if (!token) {
      this.logger.warn('BULKSMS_TOKEN no configurado. SMS no enviado.');
      return;
    }

    try {
      const response = await fetch('https://api.bulksms.com/v1/messages', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${Buffer.from(token).toString('base64')}`,
          'Content-Type':  'application/json',
        },
        body: JSON.stringify({
          to:   telefono,
          body: mensaje,
          from: desde,
        }),
      });

      if (!response.ok) {
        this.logger.error('Error BulkSMS:', await response.text());
      } else {
        this.logger.warn(`SMS SOS enviado a ${telefono.slice(0, 4)}****`);
      }
    } catch (err) {
      this.logger.error('Error enviando SMS SOS:', err);
    }
  }

  /**
   * Enviar email transaccional via Resend.
   * Verificación de cuenta, alerta de documentos por vencer, etc.
   */
  async enviarEmail(to: string, subject: string, html: string): Promise<void> {
    const from = this.config.get('RESEND_FROM_EMAIL', 'noreply@poolsar.app');
    try {
      await this.resend.emails.send({ from, to, subject, html });
    } catch (err) {
      this.logger.error(`Error enviando email a ${to}:`, err);
    }
  }

  /**
   * Notificar a todos los agentes de policía activos de un nuevo SOS.
   * Llama a Ntfy con topic global 'poolsar-sos-dashboard'.
   */
  async notificarAgentesSos(
    sosId:          string,
    nombreAfectado: string,
    lat:            number,
    lng:            number,
  ): Promise<void> {
    const ntfyUrl = this.config.getOrThrow('NTFY_URL');
    const topic   = this.config.get('NTFY_TOPIC_SOS', 'poolsar-sos');

    await fetch(`${ntfyUrl}/${topic}`, {
      method: 'POST',
      headers: {
        'Title':    ` SOS ACTIVO  ${nombreAfectado}`,
        'Priority': 'urgent',
        'Tags':     'rotating_light,police_car',
        'Click':    `${this.config.get('SITE_URL', 'http://localhost:3000')}/dashboard/sos/${sosId}`,
      },
      body: `Nueva alerta SOS de ${nombreAfectado}\nCoordenadas: ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    });
  }

  /**
   * Notificar al contacto de emergencia del usuario via SMS.
   */
  async notificarContactoEmergencia(
    userId:  string,
    mensaje: string,
  ): Promise<void> {
    const { data: contacto } = await this.supabase
      .from('contactos_emergencia')
      .select('telefono, nombre')
      .eq('user_id', userId)
      .eq('es_principal', true)
      .single();

    if (!contacto) return;

    await this.enviarSmsSos(contacto.telefono, mensaje, 0, 0);
    this.logger.log(`Contacto de emergencia notificado: ${contacto.nombre}`);
  }

  // Emails de sistema
  async emailBienvenida(email: string, nombre: string): Promise<void> {
    await this.enviarEmail(
      email,
      '¡Bienvenido a poolsar!',
      `<h1>Hola ${nombre}</h1>
       <p>Tu cuenta ha sido creada exitosamente.</p>
       <p>Para comenzar a usar poolsar, completa tu perfil y sube tus documentos de identidad.</p>`,
    );
  }

  async emailDocumentoVencePronto(email: string, nombre: string, tipo: string, dias: number): Promise<void> {
    await this.enviarEmail(
      email,
      `Documento por vencer  ${tipo}`,
      `<h2>Hola ${nombre}</h2>
       <p>Tu <strong>${tipo}</strong> vence en <strong>${dias} días</strong>.</p>
       <p>Actualiza el documento en tu perfil para seguir usando poolsar.</p>`,
    );
  }
}

// ---------------------------------------------------------------------------
// Processor: cola SOS  procesado asíncrono de notificaciones de emergencia
// ---------------------------------------------------------------------------
@Processor('sos-notifications')
export class SosNotificationProcessor {
  private readonly logger = new Logger(SosNotificationProcessor.name);
  private readonly supabase: SupabaseRestClient;

  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly config:               ConfigService,
  ) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  @Process('notify-sos')
  async procesarNotificacionSos(job: Job<SosNotificationJob>): Promise<void> {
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
          'Title':    'ALERTA SOS - poolsar',
          'Priority': 'urgent',
          'Tags':     'rotating_light,sos',
          'Content-Type': 'text/plain',
        },
        body: `${nombreAfectado} necesita ayuda. Lat: ${lat}, Lng: ${lng}`,
      }).catch((e: any) => this.logger.error('Error push SOS:', e));
    }

    // 4. Marcar en DB que el contacto fue notificado
    await this.supabase
      .from('sos_alertas')
      .update({
        contacto_notificado:    true,
        contacto_notificado_en: new Date().toISOString(),
        sms_enviado:            true,
        sms_enviado_en:         new Date().toISOString(),
      })
      .eq('id', sosId);

    this.logger.warn(`Notificaciones SOS completadas: ${sosId}`);
  }
}

// ---------------------------------------------------------------------------
// API de notificaciones in-app (las apps antes leían/escribían la tabla directo)
// ---------------------------------------------------------------------------
export class ListNotificacionesQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit?: number;
}

@Injectable()
export class NotificacionesInboxService {
  private readonly supabase: SupabaseRestClient;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  /** El JWT trae el auth_id; las notificaciones cuelgan de public.users.id. */
  private async publicUserId(authId: string): Promise<string> {
    const { data } = await this.supabase.from('users').select('id').eq('auth_id', authId).single();
    if (!data) throw new NotFoundException('Usuario no encontrado.');
    return data.id;
  }

  async listar(authId: string, limit = 20) {
    const userId = await this.publicUserId(authId);
    const { data, error } = await this.supabase
      .from('notificaciones')
      .select('id, tipo, titulo, cuerpo, datos, leida, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw new Error('Error obteniendo notificaciones.');
    return data ?? [];
  }

  async marcarLeida(authId: string, id: string) {
    const userId = await this.publicUserId(authId);
    const { data } = await this.supabase
      .from('notificaciones')
      .update({ leida: true, leida_en: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId) // solo las propias
      .select('id')
      .single();
    if (!data) throw new NotFoundException('Notificación no encontrada.');
    return { id: data.id, leida: true };
  }

  async marcarTodasLeidas(authId: string) {
    const userId = await this.publicUserId(authId);
    const { data } = await this.supabase
      .from('notificaciones')
      .update({ leida: true, leida_en: new Date().toISOString() })
      .eq('user_id', userId)
      .eq('leida', false)
      .select('id');
    return { actualizadas: data?.length ?? 0 };
  }
}

@ApiTags('Notificaciones')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('notificaciones')
export class NotificacionesController {
  constructor(private readonly inbox: NotificacionesInboxService) {}

  @Get()
  @ApiOperation({ summary: 'Mis últimas notificaciones' })
  listar(@CurrentUser() user: JwtPayload, @Query() q: ListNotificacionesQueryDto) {
    return this.inbox.listar(user.sub, q.limit);
  }

  @Post('leer-todas')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Marcar todas mis notificaciones como leídas' })
  leerTodas(@CurrentUser() user: JwtPayload) {
    return this.inbox.marcarTodasLeidas(user.sub);
  }

  @Patch(':id/leida')
  @ApiOperation({ summary: 'Marcar una notificación como leída' })
  leer(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.inbox.marcarLeida(user.sub, id);
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
import { Module }               from '@nestjs/common';
import { BullModule }           from '@nestjs/bull';
import { JwtModule }            from '@nestjs/jwt';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({ secret: c.getOrThrow('JWT_SECRET') }),
    }),
    BullModule.registerQueue({ name: 'sos-notifications' }),
    BullModule.registerQueue({ name: 'email-notifications' }),
  ],
  controllers: [NotificacionesController],
  providers: [NotificationsService, SosNotificationProcessor, NotificacionesInboxService],
  exports:   [NotificationsService],
})
export class NotificationsModule {}

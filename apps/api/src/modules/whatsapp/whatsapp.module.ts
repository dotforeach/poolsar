// =============================================================================
// poolsar v0.1.0 — Módulo WhatsApp Bot
// Permite a un pasajero buscar y pedir un ride conversando por WhatsApp
// (Meta Cloud API). Sin cuenta previa: si el número no existe, se da de alta
// como pasajero nuevo antes de continuar con el flujo de búsqueda.
//
// Estado de la conversación en Redis (wa:session:<telefono>, TTL 20 min) —
// no hay UI ni JWT de por medio, todo el flujo se resuelve mensaje a mensaje.
// =============================================================================
import {
  Controller, Get, Post, Body, Query, Req, Res, HttpCode, HttpStatus,
  Injectable, Logger, Module,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';
import { createHmac, timingSafeEqual } from 'crypto';
import Redis from 'ioredis';
import { AuthModule, AuthService }   from '../auth/auth.module';
import { RidesModule, RidesService } from '../rides/rides.module';

const SESSION_TTL_SEG = 20 * 60;

type PasoConversacion = 'nombre' | 'origen' | 'destino' | 'resultados' | 'asientos';

interface PuntoUbicacion {
  nombre: string;
  lat:    number;
  lng:    number;
}

interface SesionWa {
  step:             PasoConversacion;
  authId?:          string;
  nombrePerfil?:    string;
  origen?:          PuntoUbicacion;
  destino?:         PuntoUbicacion;
  resultados?:      any[];
  rideSeleccionado?: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);
  private readonly redis:  Redis;

  constructor(
    private readonly config:      ConfigService,
    private readonly authService: AuthService,
    private readonly ridesService: RidesService,
  ) {
    this.redis = new Redis({
      host: this.config.get('REDIS_HOST', 'localhost'),
      port: this.config.get('REDIS_PORT', 6379),
    });
  }

  // ── Verificación del webhook (handshake + firma) ─────────────────────────

  getVerifyToken(): string {
    return this.config.getOrThrow<string>('WHATSAPP_VERIFY_TOKEN');
  }

  verificarFirma(rawBody: Buffer, signatureHeader: string): boolean {
    const appSecret = this.config.get<string>('WHATSAPP_APP_SECRET');
    if (!appSecret || !signatureHeader) return false;

    const esperada = 'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex');
    const bufEsperada = Buffer.from(esperada);
    const bufRecibida = Buffer.from(signatureHeader);
    if (bufEsperada.length !== bufRecibida.length) return false;
    return timingSafeEqual(bufEsperada, bufRecibida);
  }

  // ── Entrada del webhook ───────────────────────────────────────────────────

  async manejarWebhook(body: any): Promise<void> {
    const value   = body?.entry?.[0]?.changes?.[0]?.value;
    const mensaje = value?.messages?.[0];
    if (!mensaje) return; // eventos de "status" (entregado/leído) u otros, ignorar

    const telefono    = mensaje.from as string;
    const nombrePerfil = value?.contacts?.[0]?.profile?.name as string | undefined;

    try {
      await this.procesarMensaje(telefono, mensaje, nombrePerfil);
    } catch (err) {
      this.logger.error(`Error procesando mensaje de ${telefono}:`, err);
      await this.enviarTexto(telefono, 'Ocurrió un error procesando tu mensaje. Probá de nuevo en unos minutos.');
    }
  }

  // ── Máquina de estados de la conversación ────────────────────────────────

  private async procesarMensaje(telefono: string, mensaje: any, nombrePerfil?: string): Promise<void> {
    const sesion = await this.obtenerSesion(telefono);

    if (!sesion) {
      const cuenta = await this.authService.buscarPorTelefono(telefono);
      if (cuenta) {
        await this.guardarSesion(telefono, { step: 'origen', authId: cuenta.authId });
        await this.enviarTexto(telefono, '¡Hola de nuevo! 👋 ¿Desde dónde salís? Escribí la dirección o compartí tu ubicación 📍.');
      } else {
        await this.guardarSesion(telefono, { step: 'nombre', nombrePerfil });
        await this.enviarTexto(
          telefono,
          '¡Hola! 👋 Soy el asistente de poolsar. Para pedir tu primer ride necesito registrarte rápido.\n\n¿Cuál es tu nombre completo?',
        );
      }
      return;
    }

    const texto = this.extraerTexto(mensaje);

    if (texto?.trim().toLowerCase() === 'cancelar') {
      await this.borrarSesion(telefono);
      await this.enviarTexto(telefono, 'Listo, cancelé el pedido en curso. Escribime cuando quieras pedir un ride.');
      return;
    }

    switch (sesion.step) {
      case 'nombre':     return this.manejarNombre(telefono, sesion, texto);
      case 'origen':     return this.manejarOrigen(telefono, sesion, mensaje);
      case 'destino':    return this.manejarDestino(telefono, sesion, mensaje);
      case 'resultados': return this.manejarSeleccion(telefono, sesion, mensaje);
      case 'asientos':   return this.manejarAsientos(telefono, sesion, texto);
    }
  }

  private async manejarNombre(telefono: string, sesion: SesionWa, texto?: string): Promise<void> {
    if (!texto || texto.trim().split(/\s+/).length < 2) {
      await this.enviarTexto(telefono, 'Necesito tu nombre completo (nombre y apellido) para registrarte. ¿Cómo te llamás?');
      return;
    }

    try {
      const cuenta = await this.authService.registrarPasajeroDesdeWhatsapp(telefono, texto.trim());
      await this.guardarSesion(telefono, { step: 'origen', authId: cuenta.authId });
      await this.enviarTexto(
        telefono,
        `¡Gracias, ${texto.trim().split(/\s+/)[0]}! Ya sos parte de poolsar 🎉\n\n¿Desde dónde salís? Escribí la dirección o compartí tu ubicación 📍.`,
      );
    } catch (err) {
      this.logger.error(`Error registrando pasajero desde WhatsApp (${telefono}):`, err);
      await this.enviarTexto(telefono, 'Tuvimos un problema creando tu cuenta. Probá de nuevo en unos minutos.');
    }
  }

  private async manejarOrigen(telefono: string, sesion: SesionWa, mensaje: any): Promise<void> {
    const punto = await this.resolverUbicacion(mensaje);
    if (!punto) {
      await this.enviarTexto(telefono, 'No pude ubicar esa dirección. Escribí de nuevo (ej: "Multiplaza, Ciudad de Panamá") o compartí tu ubicación 📍.');
      return;
    }
    await this.guardarSesion(telefono, { ...sesion, step: 'destino', origen: punto });
    await this.enviarTexto(telefono, `📍 Origen: ${punto.nombre}\n\n¿A dónde vas? Escribí la dirección o compartí la ubicación.`);
  }

  private async manejarDestino(telefono: string, sesion: SesionWa, mensaje: any): Promise<void> {
    const punto = await this.resolverUbicacion(mensaje);
    if (!punto) {
      await this.enviarTexto(telefono, 'No pude ubicar esa dirección. Probá de nuevo o compartí la ubicación 📍.');
      return;
    }

    const rides = await this.ridesService.buscar({
      origenLat:  sesion.origen!.lat,
      origenLng:  sesion.origen!.lng,
      destinoLat: punto.lat,
      destinoLng: punto.lng,
      radiusKm:   3,
      asientos:   1,
    } as any);

    if (!rides.length) {
      await this.guardarSesion(telefono, { step: 'origen', authId: sesion.authId });
      await this.enviarTexto(telefono, 'No encontré rides disponibles cerca de tu origen por ahora 😕. Probá de nuevo más tarde, o escribí otra dirección de origen.');
      return;
    }

    await this.guardarSesion(telefono, { ...sesion, step: 'resultados', destino: punto, resultados: rides });
    await this.enviarListaRides(telefono, rides);
  }

  private async manejarSeleccion(telefono: string, sesion: SesionWa, mensaje: any): Promise<void> {
    const rideId = mensaje.interactive?.list_reply?.id;
    const ride   = sesion.resultados?.find((r) => r.id === rideId);

    if (!rideId || !ride) {
      await this.enviarTexto(telefono, 'Elegí una opción de la lista que te envié 👆.');
      return;
    }

    await this.guardarSesion(telefono, { ...sesion, step: 'asientos', rideSeleccionado: rideId });
    await this.enviarTexto(telefono, '¿Cuántos asientos necesitás? Respondé con un número del 1 al 4.');
  }

  private async manejarAsientos(telefono: string, sesion: SesionWa, texto?: string): Promise<void> {
    const asientos = parseInt(texto ?? '', 10);
    if (!asientos || asientos < 1 || asientos > 4) {
      await this.enviarTexto(telefono, 'Respondé con un número del 1 al 4, por favor.');
      return;
    }

    try {
      await this.ridesService.solicitarRide(
        sesion.rideSeleccionado!,
        sesion.authId!,
        { asientos, mensaje: 'Solicitado vía WhatsApp' } as any,
      );
      await this.borrarSesion(telefono);
      await this.enviarTexto(telefono, '✅ ¡Listo! Le avisamos al conductor. Te va a llegar el PIN de verificación cuando confirme tu viaje.');
    } catch (err: any) {
      this.logger.error(`Error solicitando ride desde WhatsApp (${telefono}):`, err);
      await this.borrarSesion(telefono);
      await this.enviarTexto(telefono, `No pude completar la solicitud: ${err?.message ?? 'error desconocido'}. Escribí cualquier mensaje para intentar de nuevo.`);
    }
  }

  // ── Resolución de ubicación (pin nativo o geocoding por texto) ───────────

  private async resolverUbicacion(mensaje: any): Promise<PuntoUbicacion | null> {
    if (mensaje.type === 'location' && mensaje.location) {
      return {
        nombre: mensaje.location.name ?? mensaje.location.address ?? 'Ubicación compartida',
        lat:    mensaje.location.latitude,
        lng:    mensaje.location.longitude,
      };
    }
    if (mensaje.type === 'text' && mensaje.text?.body) {
      return this.geocodificar(mensaje.text.body);
    }
    return null;
  }

  private async geocodificar(direccion: string): Promise<PuntoUbicacion | null> {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(direccion)}&format=json&countrycodes=pa&limit=1`;
    try {
      const res  = await fetch(url, { headers: { 'User-Agent': 'poolsar-api/0.1.0 (whatsapp-bot)' } });
      const data = await res.json() as any[];
      if (!data?.length) return null;
      return { nombre: data[0].display_name, lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    } catch (err) {
      this.logger.error('Error geocodificando dirección:', err);
      return null;
    }
  }

  private extraerTexto(mensaje: any): string | undefined {
    if (mensaje.type === 'text') return mensaje.text?.body;
    if (mensaje.type === 'interactive') {
      return mensaje.interactive?.button_reply?.id ?? mensaje.interactive?.list_reply?.id;
    }
    return undefined;
  }

  // ── Sesión (Redis) ────────────────────────────────────────────────────────

  private async obtenerSesion(telefono: string): Promise<SesionWa | null> {
    const raw = await this.redis.get(`wa:session:${telefono}`);
    return raw ? JSON.parse(raw) as SesionWa : null;
  }

  private async guardarSesion(telefono: string, sesion: SesionWa): Promise<void> {
    await this.redis.set(`wa:session:${telefono}`, JSON.stringify(sesion), 'EX', SESSION_TTL_SEG);
  }

  private async borrarSesion(telefono: string): Promise<void> {
    await this.redis.del(`wa:session:${telefono}`);
  }

  // ── Envío saliente (Meta Cloud API) ──────────────────────────────────────

  private async llamarCloudApi(payload: Record<string, unknown>): Promise<void> {
    const token         = this.config.getOrThrow<string>('WHATSAPP_CLOUD_API_TOKEN');
    const phoneNumberId = this.config.getOrThrow<string>('WHATSAPP_PHONE_NUMBER_ID');
    const version        = this.config.get('WHATSAPP_API_VERSION', 'v21.0');

    try {
      const res = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type':  'application/json',
        },
        body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
      });
      if (!res.ok) {
        this.logger.error('Error Cloud API WhatsApp:', await res.text());
      }
    } catch (err) {
      this.logger.error('Error enviando mensaje WhatsApp:', err);
    }
  }

  async enviarTexto(telefono: string, texto: string): Promise<void> {
    await this.llamarCloudApi({ to: telefono, type: 'text', text: { body: texto } });
  }

  async enviarListaRides(telefono: string, rides: any[]): Promise<void> {
    const rows = rides.slice(0, 10).map((r) => ({
      id:          r.id,
      title:       `${this.formatearHora(r.hora_salida)} · $${Number(r.precio_sugerido ?? 0).toFixed(2)}`.slice(0, 24),
      description: `${r.conductor_nombre} · ${r.vehiculo_marca} ${r.vehiculo_modelo} · ${r.asientos_disponibles - r.asientos_ocupados} disp.`.slice(0, 72),
    }));

    await this.llamarCloudApi({
      to:   telefono,
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: `Encontré ${rows.length} ride(s) cerca de tu origen 🚗` },
        action: { button: 'Ver opciones', sections: [{ title: 'Rides disponibles', rows }] },
      },
    });
  }

  private formatearHora(iso: string): string {
    return new Date(iso).toLocaleString('es-PA', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------
@ApiTags('WhatsApp Bot')
@Controller('whatsapp')
export class WhatsappController {
  private readonly logger = new Logger(WhatsappController.name);

  constructor(private readonly whatsapp: WhatsappService) {}

  @Get('webhook')
  @ApiExcludeEndpoint()
  verificar(
    @Query('hub.mode') modo: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: any,
  ): void {
    if (modo === 'subscribe' && token === this.whatsapp.getVerifyToken()) {
      res.status(200).send(challenge);
    } else {
      res.status(403).send('Forbidden');
    }
  }

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  async recibir(
    @Req() req: any,
    @Body() body: unknown,
    @Res() res: any,
  ): Promise<void> {
    const firma = (req.headers['x-hub-signature-256'] as string) ?? '';
    const raw   = req.rawBody ?? Buffer.from(JSON.stringify(body));

    if (!this.whatsapp.verificarFirma(raw, firma)) {
      res.status(401).send('Firma inválida');
      return;
    }

    // Responder rápido — Meta reintenta el webhook si no responde 200 a tiempo.
    res.status(200).send('EVENT_RECEIVED');
    this.whatsapp.manejarWebhook(body).catch((err) => this.logger.error(err));
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
@Module({
  imports:     [AuthModule, RidesModule],
  controllers: [WhatsappController],
  providers:   [WhatsappService],
})
export class WhatsappModule {}

// =============================================================================
// poolsar (monolito) — Escucha de LISTEN/NOTIFY
// Una conexión dedicada a Postgres (fuera del pool) escucha 'poolsar_realtime'
// y publica cada evento en `events$`. Si la conexión cae se reconecta con
// backoff exponencial y emite `resync` para que los clientes recarguen lo que
// pudieron perderse durante el corte.
// =============================================================================
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';
import { Subject } from 'rxjs';

export const REALTIME_CHANNEL = 'poolsar_realtime';

export type RealtimeTable = 'sos_alertas' | 'notificaciones' | 'ubicaciones_tiempo_real';

export type RealtimeMessage =
  | { type: 'change'; table: RealtimeTable; op: 'INSERT' | 'UPDATE'; new: Record<string, any>; truncated?: boolean }
  | { type: 'resync' };

const TABLES = new Set<string>(['sos_alertas', 'notificaciones', 'ubicaciones_tiempo_real']);

@Injectable()
export class PgListenerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PgListenerService.name);
  readonly events$ = new Subject<RealtimeMessage>();

  private client?: Client;
  private stopped = false;
  private attempt = 0;
  private timer?: NodeJS.Timeout;
  private everConnected = false;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    await this.connect();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.events$.complete();
    await this.client?.end().catch(() => undefined);
  }

  private async connect(): Promise<void> {
    if (this.stopped) return;
    const client = new Client({ connectionString: this.config.getOrThrow<string>('DATABASE_URL') });
    this.client = client;

    client.on('notification', (msg) => this.handle(msg.payload));
    // 'error' y 'end' pueden dispararse ambos: scheduleReconnect es idempotente.
    client.on('error', (e) => { this.logger.warn(`Conexión LISTEN con error: ${e.message}`); this.scheduleReconnect(client); });
    client.on('end', () => this.scheduleReconnect(client));

    try {
      await client.connect();
      await client.query(`LISTEN ${REALTIME_CHANNEL}`);
      const reconnected = this.everConnected;
      this.everConnected = true;
      this.attempt = 0;
      this.logger.log(`Escuchando ${REALTIME_CHANNEL}${reconnected ? ' (reconectado)' : ''}`);
      if (reconnected) this.events$.next({ type: 'resync' });
    } catch (e: any) {
      this.logger.warn(`No se pudo escuchar ${REALTIME_CHANNEL}: ${e.message}`);
      this.scheduleReconnect(client);
    }
  }

  private scheduleReconnect(from: Client): void {
    // Solo la conexión vigente puede programar una reconexión (evita duplicar).
    if (this.stopped || from !== this.client || this.timer) return;
    from.removeAllListeners();
    from.on('error', () => undefined); // evita 'unhandled error' en el cierre
    from.end().catch(() => undefined);
    const delay = Math.min(30_000, 1000 * 2 ** this.attempt++);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.connect();
    }, delay);
    this.timer.unref();
  }

  private handle(payload?: string): void {
    if (!payload) return;
    try {
      const p = JSON.parse(payload);
      if (!TABLES.has(p.table) || (p.op !== 'INSERT' && p.op !== 'UPDATE') || typeof p.new !== 'object') return;
      this.events$.next({ type: 'change', table: p.table, op: p.op, new: p.new, truncated: p.truncated });
    } catch {
      this.logger.warn('Payload de NOTIFY inválido, se ignora.');
    }
  }
}

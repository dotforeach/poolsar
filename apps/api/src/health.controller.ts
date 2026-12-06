// =============================================================================
// poolsar — Health checks
//   GET /api/v1/health        liveness: el proceso responde (sin dependencias)
//   GET /api/v1/health/ready  readiness: Postgres y Redis responden (503 si no)
// El HEALTHCHECK de Docker y el balanceador usan /ready.
// =============================================================================
import { Controller, Get, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import Redis from 'ioredis';
import { Public } from './common/guards/auth.guard';
import { redisConnection } from './common/redis.config';
import { SupabaseRestClient } from './common/supabase-rest.client';

const TIMEOUT_MS = 2000;
const conTimeout = <T>(p: Promise<T>, nombre: string): Promise<T> =>
  Promise.race([
    p,
    new Promise<T>((_, rej) => {
      const timer = setTimeout(() => rej(new Error(`${nombre}: sin respuesta en ${TIMEOUT_MS}ms`)), TIMEOUT_MS);
      // En Node devuelve Timeout (con unref); con tipos DOM es number.
      (timer as unknown as { unref?: () => void }).unref?.();
    }),
  ]);

@ApiTags('Health')
@Controller('health')
export class HealthController implements OnModuleDestroy {
  private readonly logger = new Logger(HealthController.name);
  private readonly db: SupabaseRestClient;
  private readonly redis: Redis;

  constructor(config: ConfigService) {
    this.db = new SupabaseRestClient(config);
    // Cliente dedicado al chequeo: no reintenta indefinidamente ni bloquea el arranque
    this.redis = new Redis({ ...redisConnection(config), lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: TIMEOUT_MS, enableOfflineQueue: false });
    this.redis.on('error', () => undefined); // el fallo se reporta en /ready, no como excepción global
  }

  async onModuleDestroy(): Promise<void> {
    this.redis.disconnect();
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Liveness — sin autenticación ni dependencias' })
  check() {
    return {
      status:    'ok',
      version:   '0.1.0',
      timestamp: new Date().toISOString(),
      uptime:    Math.floor(process.uptime()),
    };
  }

  @Get('ready')
  @Public()
  @ApiOperation({ summary: 'Readiness — Postgres y Redis responden' })
  async ready() {
    const resultado: Record<string, 'ok' | string> = {};
    const comprobar = async (nombre: string, fn: () => Promise<unknown>) => {
      try { await conTimeout(fn(), nombre); resultado[nombre] = 'ok'; }
      catch (e: any) { resultado[nombre] = e?.message ?? 'error'; }
    };
    await Promise.all([
      comprobar('postgres', () => this.db.ping()),
      comprobar('redis', async () => {
        if (this.redis.status === 'wait' || this.redis.status === 'end') await this.redis.connect();
        return this.redis.ping();
      }),
    ]);
    const ok = Object.values(resultado).every((v) => v === 'ok');
    if (!ok) {
      this.logger.warn(`Readiness fallida: ${JSON.stringify(resultado)}`);
      throw new ServiceUnavailableException({ status: 'unavailable', checks: resultado });
    }
    return { status: 'ready', checks: resultado };
  }
}

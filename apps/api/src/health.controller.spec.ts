// Readiness: contra Postgres y Redis reales (docker compose up -d) si hay TEST_DATABASE_URL.
import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthController } from './health.controller';
import { closeDbPools } from './common/supabase-rest.client';

const url = process.env['TEST_DATABASE_URL'];
const mk = (env: Record<string, string>) => new HealthController(new ConfigService(env));

describe('HealthController', () => {
  afterAll(() => closeDbPools());

  it('liveness no depende de nada', () => {
    const c = mk({ DATABASE_URL: 'postgresql://x:y@127.0.0.1:1/z' });
    expect(c.check().status).toBe('ok');
    return c.onModuleDestroy();
  });

  (url ? it : it.skip)('ready: ok cuando Postgres y Redis responden', async () => {
    const c = mk({ DATABASE_URL: url!, REDIS_URL: process.env['TEST_REDIS_URL'] ?? 'redis://localhost:6380' });
    await expect(c.ready()).resolves.toEqual({ status: 'ready', checks: { postgres: 'ok', redis: 'ok' } });
    await c.onModuleDestroy();
  });

  (url ? it : it.skip)('ready: 503 y detalle por dependencia si Redis no responde', async () => {
    const c = mk({ DATABASE_URL: url!, REDIS_URL: 'redis://127.0.0.1:1' });
    const err = await c.ready().catch((e) => e);
    expect(err).toBeInstanceOf(ServiceUnavailableException);
    expect(err.getResponse().checks.postgres).toBe('ok');
    expect(err.getResponse().checks.redis).not.toBe('ok');
    await c.onModuleDestroy();
  }, 10000);

  it('ready: 503 si Postgres no responde', async () => {
    const c = mk({ DATABASE_URL: 'postgresql://x:y@127.0.0.1:1/z', REDIS_URL: process.env['TEST_REDIS_URL'] ?? 'redis://localhost:6380' });
    const err = await c.ready().catch((e) => e);
    expect(err).toBeInstanceOf(ServiceUnavailableException);
    expect(err.getResponse().checks.postgres).not.toBe('ok');
    await c.onModuleDestroy();
  }, 10000);
});

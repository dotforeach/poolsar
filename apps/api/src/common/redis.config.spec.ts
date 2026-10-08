import { parseRedisUrl, redisConnection } from './redis.config';

describe('redis.config', () => {
  it('interpreta host, puerto, contraseña y db de REDIS_URL', () => {
    expect(parseRedisUrl('redis://:p%40ss@redis:6380/2')).toEqual({ host: 'redis', port: 6380, password: 'p@ss', db: 2 });
  });
  it('usa el puerto por defecto y no inventa campos', () => {
    expect(parseRedisUrl('redis://localhost')).toEqual({ host: 'localhost', port: 6379 });
  });
  it('rediss:// activa TLS (ElastiCache con cifrado en tránsito)', () => {
    expect(parseRedisUrl('rediss://:x@cache.example.com:6379').tls).toEqual({});
  });
  it('REDIS_URL tiene prioridad sobre REDIS_HOST/PORT', () => {
    const cfg = { get: (k: string, d?: unknown) => ({ REDIS_URL: 'redis://:pw@valkey:6379', REDIS_HOST: 'otro' } as any)[k] ?? d };
    expect(redisConnection(cfg)).toEqual({ host: 'valkey', port: 6379, password: 'pw' });
  });
  it('sin REDIS_URL cae a REDIS_HOST/PORT/PASSWORD', () => {
    const env: Record<string, unknown> = { REDIS_HOST: 'h', REDIS_PORT: '6381', REDIS_PASSWORD: 'pw' };
    expect(redisConnection({ get: (k: string, d?: unknown) => env[k] ?? d } as any)).toEqual({ host: 'h', port: 6381, password: 'pw' });
  });
});

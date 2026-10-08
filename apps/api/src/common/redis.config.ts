// =============================================================================
// poolsar (monolito) — Conexión a Redis desde variables de entorno
// REDIS_URL manda (redis://[:password@]host:port[/db], rediss:// para TLS); si no
// existe se usan REDIS_HOST / REDIS_PORT / REDIS_PASSWORD (compatibilidad).
// Lo usan las colas (Bull) y el cliente ioredis de WhatsApp: antes cada uno leía
// variables distintas y en producción las colas ignoraban la contraseña de REDIS_URL.
// =============================================================================
import type { ConfigService } from '@nestjs/config';

export interface RedisConnection {
  host: string;
  port: number;
  password?: string;
  username?: string;
  db?: number;
  tls?: Record<string, never>;
}

export function parseRedisUrl(url: string): RedisConnection {
  const u = new URL(url);
  const db = u.pathname && u.pathname !== '/' ? Number(u.pathname.slice(1)) : undefined;
  return {
    host: u.hostname,
    port: u.port ? Number(u.port) : 6379,
    ...(u.password ? { password: decodeURIComponent(u.password) } : {}),
    ...(u.username ? { username: decodeURIComponent(u.username) } : {}),
    ...(db !== undefined && !Number.isNaN(db) ? { db } : {}),
    ...(u.protocol === 'rediss:' ? { tls: {} } : {}),
  };
}

export function redisConnection(config: Pick<ConfigService, 'get'>): RedisConnection {
  const url = config.get<string>('REDIS_URL');
  if (url) return parseRedisUrl(url);
  const password = config.get<string>('REDIS_PASSWORD');
  return {
    host: config.get<string>('REDIS_HOST', 'localhost'),
    port: Number(config.get('REDIS_PORT', 6379)),
    ...(password ? { password } : {}),
  };
}

/**
 * Opciones raíz de @nestjs/bull. OJO: Bull (a diferencia de BullMQ) lee la opción `redis`;
 * pasar `connection` se ignora en silencio y la cola termina en localhost:6379 —que en
 * desarrollo puede ser el Redis de OTRO proyecto, y en producción no existe.
 */
export function bullRootOptions(config: Pick<ConfigService, 'get'>) {
  return { redis: redisConnection(config) };
}

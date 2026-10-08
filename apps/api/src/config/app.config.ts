// =============================================================================
// poolsar v0.1.0 — Configuración de la aplicación NestJS
// Validada al inicio. Si falta una variable requerida, la app no arranca.
// =============================================================================
import { registerAs } from '@nestjs/config';

export const appConfig = registerAs('app', () => ({
  port:        parseInt(process.env['PORT'] ?? '4001', 10),
  env:         process.env['NODE_ENV'] ?? 'development',
  corsOrigins: (process.env['CORS_ORIGINS'] ?? 'http://localhost:3000').split(','),
}));

export const databaseConfig = registerAs('database', () => ({
  url:      process.env['DATABASE_URL']!,
  redisUrl: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
}));

export const authConfig = registerAs('auth', () => ({
  jwtSecret:       process.env['JWT_SECRET']!,
  accessTtlSeconds: parseInt(process.env['ACCESS_TOKEN_TTL_SECONDS'] ?? '3600', 10),
  refreshTtlDays:   parseInt(process.env['REFRESH_TOKEN_TTL_DAYS'] ?? '30', 10),
}));

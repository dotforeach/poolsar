"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.supabaseConfig = exports.databaseConfig = exports.appConfig = void 0;
// =============================================================================
// poolsar v0.1.0 — Configuración de la aplicación NestJS
// Validada al inicio. Si falta una variable requerida, la app no arranca.
// =============================================================================
const config_1 = require("@nestjs/config");
exports.appConfig = (0, config_1.registerAs)('app', () => ({
    port: parseInt(process.env['PORT'] ?? '4001', 10),
    env: process.env['NODE_ENV'] ?? 'development',
    corsOrigins: (process.env['CORS_ORIGINS'] ?? 'http://localhost:3000').split(','),
}));
exports.databaseConfig = (0, config_1.registerAs)('database', () => ({
    url: process.env['DATABASE_URL'],
    redisUrl: process.env['REDIS_URL'] ?? 'redis://localhost:6379',
}));
exports.supabaseConfig = (0, config_1.registerAs)('supabase', () => ({
    url: process.env['SUPABASE_URL'],
    jwtSecret: process.env['SUPABASE_JWT_SECRET'],
    serviceRoleKey: process.env['SERVICE_ROLE_KEY'],
    anonKey: process.env['ANON_KEY'],
}));
//# sourceMappingURL=app.config.js.map
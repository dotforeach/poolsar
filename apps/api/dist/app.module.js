"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
// =============================================================================
// poolsar v0.1.0 — AppModule raíz
// =============================================================================
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const throttler_1 = require("@nestjs/throttler");
const schedule_1 = require("@nestjs/schedule");
const bull_1 = require("@nestjs/bull");
const health_controller_1 = require("./health.controller");
// Módulos de dominio
const auth_module_1 = require("./modules/auth/auth.module");
const users_module_1 = require("./modules/users/users.module");
const rides_module_1 = require("./modules/rides/rides.module");
const sos_module_1 = require("./modules/sos/sos.module");
const telemetry_module_1 = require("./modules/telemetry/telemetry.module");
const subscriptions_module_1 = require("./modules/subscriptions/subscriptions.module");
const vehicles_module_1 = require("./modules/vehicles/vehicles.module");
const notifications_module_1 = require("./modules/notifications/notifications.module");
const moderacion_module_1 = require("./modules/moderacion/moderacion.module");
const admin_module_1 = require("./modules/admin/admin.module");
const planes_module_1 = require("./modules/planes/planes.module");
const calificaciones_module_1 = require("./modules/calificaciones/calificaciones.module");
// Config
const app_config_1 = require("./config/app.config");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            // ---------------------------------------------------------------------------
            // Configuración global — disponible en todos los módulos
            // ---------------------------------------------------------------------------
            config_1.ConfigModule.forRoot({
                isGlobal: true,
                load: [app_config_1.appConfig],
                envFilePath: ['.env', '../../.env'],
            }),
            // ---------------------------------------------------------------------------
            // Rate limiting — protección contra abuso
            // ---------------------------------------------------------------------------
            throttler_1.ThrottlerModule.forRoot([
                { name: 'short', ttl: 1000, limit: 10 }, // 10 req/seg
                { name: 'medium', ttl: 10000, limit: 50 }, // 50 req/10seg
                { name: 'long', ttl: 60000, limit: 200 }, // 200 req/min
            ]),
            // ---------------------------------------------------------------------------
            // Tareas programadas (reset mensual de rides, limpieza de ubicaciones)
            // ---------------------------------------------------------------------------
            schedule_1.ScheduleModule.forRoot(),
            // ---------------------------------------------------------------------------
            // BullMQ — colas de trabajo asíncronas sobre Valkey
            // ---------------------------------------------------------------------------
            bull_1.BullModule.forRootAsync({
                imports: [config_1.ConfigModule],
                inject: [config_1.ConfigService],
                useFactory: (config) => ({
                    connection: {
                        host: config.get('REDIS_HOST', 'localhost'),
                        port: config.get('REDIS_PORT', 6379),
                    },
                }),
            }),
            // ---------------------------------------------------------------------------
            // Módulos de dominio
            // ---------------------------------------------------------------------------
            auth_module_1.AuthModule,
            users_module_1.UsersModule,
            rides_module_1.RidesModule,
            sos_module_1.SosModule,
            telemetry_module_1.TelemetryModule,
            subscriptions_module_1.SubscriptionsModule,
            vehicles_module_1.VehiclesModule,
            notifications_module_1.NotificationsModule,
            moderacion_module_1.ModerationModule,
            admin_module_1.AdminModule,
            planes_module_1.PlanesModule,
            calificaciones_module_1.CalificacionesModule,
        ],
        controllers: [health_controller_1.HealthController],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map
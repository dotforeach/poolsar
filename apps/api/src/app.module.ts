// =============================================================================
// poolsar v0.1.0 — AppModule raíz
// =============================================================================
import { Module }               from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule }      from '@nestjs/throttler';
import { ScheduleModule }       from '@nestjs/schedule';
import { BullModule }           from '@nestjs/bull';
import { HealthController }     from './health.controller';

// Módulos de dominio
import { AuthModule }           from './modules/auth/auth.module';
import { UsersModule }          from './modules/users/users.module';
import { RidesModule }          from './modules/rides/rides.module';
import { SosModule }            from './modules/sos/sos.module';
import { TelemetryModule }      from './modules/telemetry/telemetry.module';
import { SubscriptionsModule }  from './modules/subscriptions/subscriptions.module';
import { VehiclesModule }       from './modules/vehicles/vehicles.module';
import { NotificationsModule }  from './modules/notifications/notifications.module';
import { ModerationModule }     from './modules/moderacion/moderacion.module';
import { AdminModule }          from './modules/admin/admin.module';
import { PlanesModule }         from './modules/planes/planes.module';
import { CalificacionesModule } from './modules/calificaciones/calificaciones.module';
import { StorageModule }       from './modules/storage/storage.module';
import { EmpresasModule }       from './modules/empresas/empresas.module';
import { WhatsappModule }       from './modules/whatsapp/whatsapp.module';
import { RealtimeModule }       from './modules/realtime/realtime.module';

// Config
import { appConfig }            from './config/app.config';



@Module({
  imports: [
    // ---------------------------------------------------------------------------
    // Configuración global — disponible en todos los módulos
    // ---------------------------------------------------------------------------
    ConfigModule.forRoot({
      isGlobal:   true,
      load:       [appConfig],
      envFilePath: ['.env', '../../.env'],
    }),

    // ---------------------------------------------------------------------------
    // Rate limiting — protección contra abuso
    // ---------------------------------------------------------------------------
    ThrottlerModule.forRoot([
      { name: 'short',  ttl: 1000,  limit: 10  },  // 10 req/seg
      { name: 'medium', ttl: 10000, limit: 50  },  // 50 req/10seg
      { name: 'long',   ttl: 60000, limit: 200 },  // 200 req/min
    ]),

    // ---------------------------------------------------------------------------
    // Tareas programadas (reset mensual de rides, limpieza de ubicaciones)
    // ---------------------------------------------------------------------------
    ScheduleModule.forRoot(),

    // ---------------------------------------------------------------------------
    // BullMQ — colas de trabajo asíncronas sobre Valkey
    // ---------------------------------------------------------------------------
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject:  [ConfigService],
      useFactory: (config: ConfigService): any => ({
        connection: {
          host: config.get('REDIS_HOST', 'localhost'),
          port: config.get('REDIS_PORT', 6379),
        },
      }),
    }),

    // ---------------------------------------------------------------------------
    // Módulos de dominio
    // ---------------------------------------------------------------------------
    AuthModule,
    UsersModule,
    RidesModule,
    SosModule,
    TelemetryModule,
    SubscriptionsModule,
    VehiclesModule,
    NotificationsModule,
    ModerationModule,
    AdminModule,
    PlanesModule,
    CalificacionesModule,
    StorageModule,
    EmpresasModule,
    WhatsappModule,
    RealtimeModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

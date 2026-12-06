// =============================================================================
// poolsar v0.1.0 — API Bootstrap
// NestJS 11 + Fastify adapter
// =============================================================================
import { NestFactory }          from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService }        from '@nestjs/config';
import { AppModule }            from './app.module';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { RealtimeAdapter }      from './modules/realtime/realtime.module';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: false,
      bodyLimit: 10485760,
      // IP real del cliente tras Caddy/ALB (rate limiting por IP). Número de
      // proxies de confianza delante de la API; 0 = ninguno.
      // fastify acepta un número de saltos en runtime aunque sus tipos 5.12 no lo declaren.
      trustProxy: (Number(process.env['TRUST_PROXY_HOPS'] ?? 0) || false) as unknown as boolean,
    }),
    { rawBody: true }, // necesario para verificar la firma del webhook de WhatsApp
  );

  const config = app.get(ConfigService);
  const port   = config.get<number>('PORT', 4001);
  const env    = config.get<string>('NODE_ENV', 'development');

  // Filtro global de excepciones
  app.useGlobalFilters(new GlobalExceptionFilter());

  // CORS
  // ---------------------------------------------------------------------------
  const corsOrigins = config.get<string>('CORS_ORIGINS', 'http://localhost:3000').split(',');
  logger.log('CORS origins: ' + JSON.stringify(corsOrigins));
  app.enableCors({
    origin:      corsOrigins,
    credentials: true,
  });
  // WebSocket (Socket.IO) con el mismo CORS; reemplaza a Supabase Realtime
  app.useWebSocketAdapter(new RealtimeAdapter(app, corsOrigins));

  // ---------------------------------------------------------------------------
  // Validación global — rechaza cualquier DTO con campos desconocidos
  // ---------------------------------------------------------------------------
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist:            true,   // Elimina campos no declarados en el DTO
      forbidNonWhitelisted: true,   // Error si llegan campos no permitidos
      transform:            true,   // Transforma tipos automáticamente
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // ---------------------------------------------------------------------------
  // Prefijo global de la API
  // ---------------------------------------------------------------------------
  app.setGlobalPrefix('api/v1');

  // ---------------------------------------------------------------------------
  // Swagger — solo en desarrollo
  // ---------------------------------------------------------------------------
  if (env !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('poolsar API')
      .setDescription('API REST de la plataforma de carpooling poolsar v0.1.0')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
    logger.log(`Swagger disponible en: http://localhost:${port}/api/docs`);
  }

  await app.listen(port, '0.0.0.0');
  logger.log(`poolsar API corriendo en: http://localhost:${port}/api/v1`);
  logger.log(`Entorno: ${env}`);
}

bootstrap();

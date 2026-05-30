"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
// =============================================================================
// poolsar v0.1.0 — API Bootstrap
// NestJS 11 + Fastify adapter
// =============================================================================
const core_1 = require("@nestjs/core");
const platform_fastify_1 = require("@nestjs/platform-fastify");
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const config_1 = require("@nestjs/config");
const app_module_1 = require("./app.module");
const global_exception_filter_1 = require("./common/filters/global-exception.filter");
async function bootstrap() {
    const logger = new common_1.Logger('Bootstrap');
    const app = await core_1.NestFactory.create(app_module_1.AppModule, new platform_fastify_1.FastifyAdapter({ logger: false, bodyLimit: 10485760 }));
    const config = app.get(config_1.ConfigService);
    const port = config.get('PORT', 4001);
    const env = config.get('NODE_ENV', 'development');
    // Filtro global de excepciones
    app.useGlobalFilters(new global_exception_filter_1.GlobalExceptionFilter());
    // CORS
    // ---------------------------------------------------------------------------
    app.enableCors({
        origin: config.get('CORS_ORIGINS', 'http://localhost:3000').split(','),
        credentials: true,
    });
    // ---------------------------------------------------------------------------
    // Validación global — rechaza cualquier DTO con campos desconocidos
    // ---------------------------------------------------------------------------
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true, // Elimina campos no declarados en el DTO
        forbidNonWhitelisted: true, // Error si llegan campos no permitidos
        transform: true, // Transforma tipos automáticamente
        transformOptions: {
            enableImplicitConversion: true,
        },
    }));
    // ---------------------------------------------------------------------------
    // Prefijo global de la API
    // ---------------------------------------------------------------------------
    app.setGlobalPrefix('api/v1');
    // ---------------------------------------------------------------------------
    // Swagger — solo en desarrollo
    // ---------------------------------------------------------------------------
    if (env !== 'production') {
        const swaggerConfig = new swagger_1.DocumentBuilder()
            .setTitle('poolsar API')
            .setDescription('API REST de la plataforma de carpooling poolsar v0.1.0')
            .setVersion('0.1.0')
            .addBearerAuth()
            .build();
        const document = swagger_1.SwaggerModule.createDocument(app, swaggerConfig);
        swagger_1.SwaggerModule.setup('api/docs', app, document);
        logger.log(`Swagger disponible en: http://localhost:${port}/api/docs`);
    }
    await app.listen(port, '0.0.0.0');
    logger.log(`poolsar API corriendo en: http://localhost:${port}/api/v1`);
    logger.log(`Entorno: ${env}`);
}
bootstrap();
//# sourceMappingURL=main.js.map
// =============================================================================
// poolsar v0.1.0 — Filtro global de excepciones NestJS
// Convierte errores a respuestas JSON consistentes.
// Registra errores inesperados para debugging.
// =============================================================================
import {
  ExceptionFilter, Catch, ArgumentsHost,
  HttpException, HttpStatus, Logger,
} from '@nestjs/common';


@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx      = host.switchToHttp();
    const response = ctx.getResponse<any>();
    const request  = ctx.getRequest<any>();

    let status  = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Error interno del servidor.';
    let error   = 'Internal Server Error';

    if (exception instanceof HttpException) {
      status  = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        message = body;
      } else if (typeof body === 'object' && body !== null) {
        const b = body as Record<string, unknown>;
        message = Array.isArray(b['message'])
          ? (b['message'] as string[]).join('; ')
          : String(b['message'] ?? message);
        error = String(b['error'] ?? error);
      }
    } else if (exception instanceof Error) {
      // Error de negocio con código P0001 de PostgreSQL (trigger)
      if (exception.message.includes('P0001')) {
        status  = HttpStatus.BAD_REQUEST;
        message = exception.message.replace('P0001:', '').trim();
      } else {
        this.logger.error(
          `Unhandled error on ${request.method} ${request.url}`,
          exception.stack,
        );
      }
    }

    response.status(status).send({
      statusCode: status,
      message,
      error,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}

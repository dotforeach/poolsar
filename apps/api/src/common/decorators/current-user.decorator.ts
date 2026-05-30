// =============================================================================
// poolsar v0.1.0 — Decorador @CurrentUser()
// Extrae el payload JWT del request en controladores NestJS.
// Uso: @CurrentUser() user: JwtPayload
// =============================================================================
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { JwtPayload } from '../guards/auth.guard';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload => {
    const request = ctx.switchToHttp().getRequest();
    return request.user as JwtPayload;
  },
);

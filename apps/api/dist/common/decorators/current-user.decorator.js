"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CurrentUser = void 0;
// =============================================================================
// poolsar v0.1.0 — Decorador @CurrentUser()
// Extrae el payload JWT del request en controladores NestJS.
// Uso: @CurrentUser() user: JwtPayload
// =============================================================================
const common_1 = require("@nestjs/common");
exports.CurrentUser = (0, common_1.createParamDecorator)((_data, ctx) => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
});
//# sourceMappingURL=current-user.decorator.js.map
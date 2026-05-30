import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/guards/auth.guard';
export declare class CrearCheckoutDto {
    planTipo: 'basico' | 'pro' | 'equipo' | 'empresa';
}
export declare class SubscriptionsService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    constructor(config: ConfigService);
    private getYappyToken;
    crearCheckout(conductorAuthId: string, planTipo: 'basico' | 'pro' | 'equipo' | 'empresa'): Promise<{
        order_url: string;
        order_id: string;
    }>;
    procesarCallback(params: {
        orderId: string;
        status: string;
        confirmationNumber: string;
        hash: string;
    }): Promise<{
        ok: boolean;
        message: string;
    }>;
    private activarSuscripcion;
    getMiSuscripcion(conductorAuthId: string): Promise<any>;
}
export declare class SubscriptionsController {
    private readonly service;
    constructor(service: SubscriptionsService);
    miSuscripcion(user: JwtPayload): Promise<any>;
    checkout(user: JwtPayload, dto: CrearCheckoutDto): Promise<{
        order_url: string;
        order_id: string;
    }>;
    /**
     * GET /api/v1/subscriptions/yappy/callback
     * Yappy llama a esta URL después de que el usuario paga (o cancela).
     * Debe ser pública (sin auth) y registrada en el portal de Yappy Comercial.
     *
     * Query params de Yappy:
     *   orderId, status ("E"|"R"|"C"), confirmationNumber, hash
     */
    yappyCallback(orderId: string, status: string, confirmationNumber: string, hash: string): Promise<{
        ok: boolean;
        message: string;
    }>;
}
export declare class SubscriptionsModule {
}

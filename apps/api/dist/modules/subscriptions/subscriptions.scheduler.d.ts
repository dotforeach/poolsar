import { ConfigService } from '@nestjs/config';
export declare class SubscriptionsScheduler {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    constructor(config: ConfigService);
    cobrarRidesExtra(): Promise<void>;
    vencerSuscripciones(): Promise<void>;
    alertarDocumentosProximos(): Promise<void>;
    alertarVehiculosProximos(): Promise<void>;
    limpiarUbicacionesAntiguas(): Promise<void>;
    resumenSemanal(): Promise<void>;
}

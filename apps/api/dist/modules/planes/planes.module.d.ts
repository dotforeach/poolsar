import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/guards/auth.guard';
type PlanTipo = 'free' | 'basico' | 'pro' | 'equipo' | 'empresa';
export declare class UpgradePlanDto {
    plan: PlanTipo;
}
export declare class CrearOrganizacionDto {
    nombre: string;
    tipo: string;
    contactoNombre?: string;
    contactoEmail?: string;
    contactoTelefono?: string;
    planTipo: 'equipo' | 'empresa';
}
export declare class AgregarConductorOrganizacionDto {
    conductorUserId: string;
}
export declare class PlanesService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    private stripe;
    constructor(config: ConfigService);
    getPlanes(): Promise<any>;
    getResumenMensual(conductorAuthId: string): Promise<any>;
    upgradePlan(conductorAuthId: string, nuevoPlan: PlanTipo): Promise<{
        checkoutUrl: string;
    }>;
    downgradeFree(conductorAuthId: string): Promise<{
        message: string;
    }>;
    procesarWebhookPlan(payload: Buffer, signature: string): Promise<void>;
    crearOrganizacion(adminAuthId: string, dto: CrearOrganizacionDto): Promise<any>;
    getOrganizaciones(): Promise<any>;
    agregarConductorOrganizacion(organizacionId: string, conductorPublicUserId: string): Promise<any>;
    getCobrosPendientesMes(): Promise<any>;
    marcarRideExtraCobrado(conductorId: string, mes: string, paymentIntent: string): Promise<void>;
}
export declare class PlanesController {
    private readonly service;
    constructor(service: PlanesService);
    getPlanes(): Promise<any>;
    resumenMensual(user: JwtPayload): Promise<any>;
    upgrade(user: JwtPayload, dto: UpgradePlanDto): Promise<{
        checkoutUrl: string;
    }>;
    downgradeFree(user: JwtPayload): Promise<{
        message: string;
    }>;
    getOrganizaciones(): Promise<any>;
    crearOrganizacion(user: JwtPayload, dto: CrearOrganizacionDto): Promise<any>;
    agregarConductor(orgId: string, dto: AgregarConductorOrganizacionDto): Promise<any>;
}
export declare class PlanesModule {
}
export {};

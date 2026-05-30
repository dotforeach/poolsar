import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/guards/auth.guard';
export declare class CrearIncidenteDto {
    rideId?: string;
    reportadoContra?: string;
    titulo: string;
    descripcion: string;
    evidenciaUrls?: string[];
}
export declare class ActualizarIncidenteDto {
    estado: string;
    resolucion?: string;
    asignadoA?: string;
}
export declare class ModerationService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    constructor(config: ConfigService);
    crearIncidente(authId: string, dto: CrearIncidenteDto): Promise<any>;
    getIncidentes(estado?: string, page?: number, limit?: number): Promise<{
        data: any;
        total: number;
        page: number;
        totalPages: number;
    }>;
    getIncidente(id: string): Promise<any>;
    actualizarIncidente(moderadorAuthId: string, id: string, dto: ActualizarIncidenteDto): Promise<any>;
    getColaVerificacion(): Promise<{
        documentosPendientes: any;
        vehiculosPendientes: any;
        total: any;
    }>;
    getEstadisticas(): Promise<{
        incidentesAbiertos: number;
        documentosPendientes: number;
        vehiculosPendientes: number;
        cuentasSuspendidas: number;
    }>;
}
export declare class ModerationController {
    private readonly service;
    constructor(service: ModerationService);
    crear(user: JwtPayload, dto: CrearIncidenteDto): Promise<any>;
    getIncidentes(estado?: string, page?: number): Promise<{
        data: any;
        total: number;
        page: number;
        totalPages: number;
    }>;
    getIncidente(id: string): Promise<any>;
    actualizar(user: JwtPayload, id: string, dto: ActualizarIncidenteDto): Promise<any>;
    colaVerificacion(): Promise<{
        documentosPendientes: any;
        vehiculosPendientes: any;
        total: any;
    }>;
    estadisticas(): Promise<{
        incidentesAbiertos: number;
        documentosPendientes: number;
        vehiculosPendientes: number;
        cuentasSuspendidas: number;
    }>;
}
export declare class ModerationModule {
}

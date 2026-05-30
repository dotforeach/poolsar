import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/guards/auth.guard';
export declare class CrearCalificacionDto {
    rideId: string;
    evaluadoId: string;
    puntuacion: number;
    comentario?: string;
}
export declare class CalificacionesService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    constructor(config: ConfigService);
    crear(evaluadorAuthId: string, dto: CrearCalificacionDto): Promise<any>;
    getPendientes(authId: string): Promise<any>;
    getRecibidas(userId: string, limit?: number): Promise<any>;
    private verificarConductor;
    private verificarPasajero;
}
export declare class CalificacionesController {
    private readonly service;
    constructor(service: CalificacionesService);
    crear(user: JwtPayload, dto: CrearCalificacionDto): Promise<any>;
    pendientes(user: JwtPayload): Promise<any>;
    recibidas(userId: string): Promise<any>;
}
export declare class CalificacionesModule {
}

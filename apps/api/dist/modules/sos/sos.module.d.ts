import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { JwtPayload } from '../../common/guards/auth.guard';
import { LocationService } from './sos-location.service';
type CreateSosDto = any;
type SosAlerta = any;
export declare class CreateSosRequestDto implements CreateSosDto {
    rideId?: string;
    lat: number;
    lng: number;
}
export declare class UpdateSosDto {
    estado: 'atendido' | 'falsa_alarma' | 'cerrado';
    notasAtencion?: string;
}
export declare class SosService {
    private readonly config;
    private readonly sosQueue;
    private readonly logger;
    private readonly supabase;
    constructor(config: ConfigService, sosQueue: Queue);
    /**
     * Activa una alerta SOS.
     * 1. Obtiene datos del usuario y ride (si aplica)
     * 2. Inserta en sos_alertas con datos denormalizados
     * 3. Encola notificaciones (SMS + push a agentes)
     * Supabase Realtime notifica al dashboard de policía automáticamente
     * por el INSERT en la tabla sos_alertas.
     */
    activarSos(userId: string, userRole: string, dto: CreateSosRequestDto): Promise<SosAlerta>;
    actualizarSos(sosId: string, agenteAuthId: string, dto: UpdateSosDto): Promise<SosAlerta>;
    getSosActivos(): Promise<SosAlerta[]>;
}
export declare class SosController {
    private readonly sosService;
    private readonly locationService;
    constructor(sosService: SosService, locationService: LocationService);
    activar(user: JwtPayload, dto: CreateSosRequestDto): Promise<SosAlerta>;
    getActivos(): Promise<SosAlerta[]>;
    actualizar(id: string, user: JwtPayload, dto: UpdateSosDto): Promise<SosAlerta>;
    actualizarUbicacion(user: JwtPayload, body: {
        sosId: string;
        lat: number;
        lng: number;
        velocidadKmh?: number;
    }): Promise<void>;
}
export declare class SosModule {
}
export {};

import { ConfigService } from '@nestjs/config';
export interface UpdateLocationPayload {
    rideId?: string;
    sosId?: string;
    lat: number;
    lng: number;
    velocidadKmh?: number;
}
export declare class LocationService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    constructor(config: ConfigService);
    /**
     * Actualiza ubicación del conductor durante un ride activo.
     * Inserta en ubicaciones_tiempo_real (Supabase Realtime lo transmite al pasajero).
     */
    actualizarUbicacionRide(conductorAuthId: string, payload: UpdateLocationPayload): Promise<void>;
    /**
     * Actualiza ubicación durante un SOS activo.
     * Inserta en sos_ubicaciones para historial del agente.
     */
    actualizarUbicacionSos(userId: string, payload: UpdateLocationPayload): Promise<void>;
}

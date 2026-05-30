import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/guards/auth.guard';
type Ride = any;
type CreateRideDto = any;
type SearchRidesDto = any;
import { NotificationsService } from '../notifications/notifications.module';
export declare class CreateRideRequestDto implements CreateRideDto {
    vehiculoId: string;
    origenNombre: string;
    origenDireccion: string;
    origenLat: number;
    origenLng: number;
    destinoNombre: string;
    destinoDireccion: string;
    destinoLat: number;
    destinoLng: number;
    asientosDisponibles: number;
    horaSalida: string;
    precioSugerido?: number;
    notas?: string;
    permiteEquipaje?: boolean;
    soloMujeres?: boolean;
}
export declare class SearchRidesQueryDto implements SearchRidesDto {
    origenLat: number;
    origenLng: number;
    destinoLat: number;
    destinoLng: number;
    radiusKm?: number;
    fecha?: string;
    asientos?: number;
    soloMujeres?: boolean;
}
export declare class UpdateRideStatusDto {
    estado: 'en_camino_pasajero' | 'en_curso' | 'completado' | 'cancelado_conductor';
    motivoCancelacion?: string;
}
export declare class RequestRideDto {
    asientos: number;
    mensaje?: string;
}
export declare class RidesService {
    private readonly config;
    private readonly notifications;
    private readonly logger;
    private readonly supabase;
    constructor(config: ConfigService, notifications: NotificationsService);
    /**
     * Resuelve el UUID interno de public.users a partir del auth_id del JWT.
     * auth_id (JWT sub)  public.users.id
     */
    private getPublicUserId;
    /**
     * Crear un ride nuevo.
     * Valida que el conductor tenga suscripción activa y vehículo verificado.
     */
    crear(conductorAuthId: string, dto: CreateRideRequestDto): Promise<Ride>;
    /**
     * Buscar rides disponibles por proximidad al origen.
     * Usa ST_DWithin de PostGIS para filtrar por radio en km.
     */
    buscar(dto: SearchRidesQueryDto): Promise<Ride[]>;
    /**
     * Actualizar el estado de un ride.
     * El trigger fn_descontar_ride_suscripcion se activa en la DB
     * cuando el estado cambia a 'en_camino_pasajero'.
     */
    actualizarEstado(rideId: string, conductorAuthId: string, dto: UpdateRideStatusDto): Promise<Ride>;
    /**
     * Pasajero solicita unirse a un ride.
     */
    solicitarRide(rideId: string, pasajeroAuthId: string, dto: RequestRideDto): Promise<any>;
    private notificarSolicitud;
    getSolicitudes(rideId: string, conductorAuthId: string): Promise<any>;
    responderSolicitud(solicitudId: string, conductorAuthId: string, estado: 'aceptada' | 'rechazada'): Promise<any>;
    confirmarPin(rideId: string, pasajeroAuthId: string, pin: string): Promise<{
        message: string;
    }>;
    getRide(rideId: string): Promise<Ride>;
    getMisRides(authId: string, role: string): Promise<Ride[]>;
}
export declare class RidesController {
    private readonly ridesService;
    constructor(ridesService: RidesService);
    crear(user: JwtPayload, dto: CreateRideRequestDto): Promise<any>;
    buscar(query: SearchRidesQueryDto): Promise<any[]>;
    misSolicitudes(user: JwtPayload): Promise<any[]>;
    getRide(id: string): Promise<any>;
    actualizarEstado(id: string, user: JwtPayload, dto: UpdateRideStatusDto): Promise<any>;
    solicitar(id: string, user: JwtPayload, dto: RequestRideDto): Promise<any>;
    getSolicitudes(id: string, user: JwtPayload): Promise<any>;
    responderSolicitud(id: string, user: JwtPayload, body: {
        estado: 'aceptada' | 'rechazada';
    }): Promise<any>;
    confirmarPin(id: string, user: JwtPayload, body: {
        pin: string;
    }): Promise<{
        message: string;
    }>;
}
export declare class RidesModule {
}
export {};

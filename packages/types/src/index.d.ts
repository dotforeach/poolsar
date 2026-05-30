export type UserRole = 'conductor' | 'pasajero' | 'moderador' | 'agente_policia' | 'administrador';
export type AccountStatus = 'pendiente_verificacion' | 'activo' | 'suspendido_temporal' | 'suspendido_permanente' | 'baneado';
export type VerificationStatus = 'pendiente' | 'aprobado' | 'rechazado' | 'vencido';
export type RideStatus = 'publicado' | 'en_camino_pasajero' | 'en_curso' | 'completado' | 'cancelado_conductor' | 'cancelado_pasajero';
export type RideRequestStatus = 'pendiente' | 'aceptada' | 'rechazada' | 'cancelada';
export type SosStatus = 'activo' | 'atendido' | 'falsa_alarma' | 'cerrado';
export type SosPriority = 'baja' | 'media' | 'alta' | 'critica';
export type IncidentStatus = 'abierto' | 'en_revision' | 'resuelto' | 'cerrado' | 'escalado';
export type SubscriptionStatus = 'activa' | 'vencida' | 'cancelada' | 'en_gracia';
export type TelemetryEventType = 'frenada_brusca' | 'aceleracion_brusca' | 'curva_pronunciada' | 'exceso_velocidad' | 'desvio_ruta' | 'telefono_en_mano';
export interface User {
    id: string;
    authId: string;
    role: UserRole;
    accountStatus: AccountStatus;
    email: string;
    phone: string | null;
    phoneVerified: boolean;
    fullName: string;
    avatarUrl: string | null;
    createdAt: string;
    updatedAt: string;
}
export interface ConductorProfile {
    id: string;
    userId: string;
    licenciaNumero: string;
    licenciaTipo: string;
    licenciaVence: string;
    licenciaVerificada: VerificationStatus;
    antecedentesVerificados: boolean;
    drivingScore: number;
    ratingPromedio: number;
    ratingTotalVotos: number;
    ridesCompletadosTotal: number;
}
export interface PasajeroProfile {
    id: string;
    userId: string;
    preferenciaMusica: boolean;
    preferenciaAc: boolean;
    preferenciaSilencio: boolean;
    ratingPromedio: number;
    ratingTotalVotos: number;
    ridesCompletadosTotal: number;
}
export interface Vehiculo {
    id: string;
    conductorId: string;
    marca: string;
    modelo: string;
    anio: number;
    color: string;
    placa: string;
    capacidadPasajeros: number;
    fotoFrenteUrl: string | null;
    fotoInteriorUrl: string | null;
    soatVence: string | null;
    soatEstado: VerificationStatus;
    revisionTecnicaVence: string | null;
    revisionTecnicaEstado: VerificationStatus;
    activo: boolean;
    verificado: boolean;
}
export interface Suscripcion {
    id: string;
    conductorId: string;
    periodoInicio: string;
    periodoFin: string;
    estado: SubscriptionStatus;
    ridesDisponibles: number;
    ridesUsados: number;
    monto: number;
    moneda: string;
    renovacionAutomatica: boolean;
}
export interface Ride {
    id: string;
    conductorId: string;
    vehiculoId: string;
    origenNombre: string;
    origenDireccion: string;
    origenLat: number;
    origenLng: number;
    destinoNombre: string;
    destinoDireccion: string;
    destinoLat: number;
    destinoLng: number;
    rutaDistanciaKm: number | null;
    rutaDuracionMin: number | null;
    rutaPolilinea: string | null;
    asientosDisponibles: number;
    asientosOcupados: number;
    horaSalida: string;
    precioSugerido: number | null;
    notas: string | null;
    permiteEquipaje: boolean;
    soloMujeres: boolean;
    estado: RideStatus;
    pinVerificacion: string;
    creadoEn: string;
    completadoEn: string | null;
    conductor_nombre?: string | null;
    conductor_rating?: number | null;
    conductor_score?: number | null;
    conductor_plan?: string | null;
    conductor_verificado?: boolean | null;
    conductor_telefono?: string | null;
    conductor_foto_url?: string | null;
    vehiculo_placa?: string | null;
    vehiculo_marca?: string | null;
    vehiculo_modelo?: string | null;
    vehiculo_color?: string | null;
    distancia_origen_m?: number | null;
}
export interface RideSolicitud {
    id: string;
    rideId: string;
    pasajeroId: string;
    asientos: number;
    estado: RideRequestStatus;
    mensaje: string | null;
    creadoEn: string;
}
export interface UbicacionTiempoReal {
    rideId: string;
    conductorId: string;
    lat: number;
    lng: number;
    velocidadKmh: number | null;
    rumbo: number | null;
    registradoEn: string;
}
export interface SosAlerta {
    id: string;
    activadoPor: string;
    activadoPorRol: UserRole;
    rideId: string | null;
    lat: number;
    lng: number;
    direccionAproximada: string | null;
    prioridad: SosPriority;
    estado: SosStatus;
    afectadoNombre: string;
    afectadoTelefono: string | null;
    afectadoFotoUrl: string | null;
    vehiculoPlaca: string | null;
    vehiculoMarca: string | null;
    vehiculoModelo: string | null;
    vehiculoColor: string | null;
    atendidoPor: string | null;
    atendidoEn: string | null;
    notasAtencion: string | null;
    activadoEn: string;
    cerradoEn: string | null;
    contactoNotificado: boolean;
    smsEnviado: boolean;
}
export interface TelemetriaEvento {
    id: string;
    rideId: string;
    conductorId: string;
    tipo: TelemetryEventType;
    severidad: 1 | 2 | 3;
    lat: number | null;
    lng: number | null;
    velocidadKmh: number | null;
    penalizacion: number;
    registradoEn: string;
}
export interface CreateRideDto {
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
export interface SearchRidesDto {
    origenLat: number;
    origenLng: number;
    destinoLat: number;
    destinoLng: number;
    radiusKm?: number;
    fecha?: string;
    asientos?: number;
    soloMujeres?: boolean;
}
export interface CreateSosDto {
    rideId?: string;
    lat: number;
    lng: number;
}
export interface UpdateLocationDto {
    rideId: string;
    lat: number;
    lng: number;
    velocidadKmh?: number;
    rumbo?: number;
    precisionM?: number;
}
export interface TelemetriaEventoDto {
    rideId: string;
    tipo: TelemetryEventType;
    severidad: 1 | 2 | 3;
    lat?: number;
    lng?: number;
    velocidadKmh?: number;
    valorSensor?: number;
}
export interface ApiResponse<T> {
    data: T;
    message?: string;
}
export interface ApiErrorResponse {
    statusCode: number;
    message: string;
    error?: string;
}
export interface PaginatedResponse<T> {
    data: T[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}
export type RealtimeEvent = {
    type: 'ubicacion_actualizada';
    payload: UbicacionTiempoReal;
} | {
    type: 'sos_activado';
    payload: SosAlerta;
} | {
    type: 'sos_actualizado';
    payload: Pick<SosAlerta, 'id' | 'estado' | 'lat' | 'lng'>;
} | {
    type: 'ride_actualizado';
    payload: Pick<Ride, 'id' | 'estado'>;
} | {
    type: 'solicitud_respondida';
    payload: Pick<RideSolicitud, 'id' | 'estado'>;
};

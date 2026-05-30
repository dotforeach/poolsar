import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/guards/auth.guard';
type TelemetryEventType = string;
export declare class PuntoTelemetriaDto {
    lat: number;
    lng: number;
    velocidadKmh: number;
    acelerometroX: number;
    acelerometroY: number;
    acelerometroZ: number;
    rumbo: number;
    timestamp?: string;
}
export declare class EventoTelemetriaDto {
    tipo: TelemetryEventType;
    severidad: 1 | 2 | 3;
    lat: number;
    lng: number;
    velocidadKmh?: number;
    valorSensor?: number;
}
export declare class EnviarTelemetriaDto {
    rideId: string;
    puntos: PuntoTelemetriaDto[];
    eventos?: EventoTelemetriaDto[];
}
export declare class ResumenRideDto {
    rideId: string;
    frenadasBruscas: number;
    aceleracionesBruscas: number;
    curvasPronunciadas: number;
    excesosVelocidad: number;
    desviosRuta: number;
    velocidadMaximaKmh?: number;
    velocidadPromedioKmh?: number;
    distanciaKm?: number;
    duracionMin?: number;
}
export declare class TelemetryService {
    private readonly config;
    private readonly logger;
    private readonly influx;
    private readonly supabase;
    private readonly PENALIZACIONES;
    constructor(config: ConfigService);
    /**
     * Recibe batch de puntos GPS + eventos y los escribe en InfluxDB.
     * Los eventos críticos también se persisten en PostgreSQL.
     */
    procesarBatch(conductorAuthId: string, dto: EnviarTelemetriaDto): Promise<void>;
    /**
     * Al completar un ride, guarda el resumen y actualiza el driving_score.
     * El trigger fn_actualizar_driving_score se dispara automáticamente.
     */
    guardarResumen(conductorAuthId: string, dto: ResumenRideDto): Promise<void>;
    getReporteConductor(conductorId: string, opts: {
        desde?: string;
        hasta?: string;
        limit: number;
    }): Promise<{
        conductor: any;
        resumenes: any;
        conteoEventos: any;
        totalRides: any;
        scorePromedio: string;
    }>;
    getConductoresRiesgo(umbral?: number): Promise<any>;
    getMiTelemetria(conductorAuthId: string, limit: number): Promise<any>;
}
export declare class TelemetryController {
    private readonly telemetryService;
    constructor(telemetryService: TelemetryService);
    batch(user: JwtPayload, dto: EnviarTelemetriaDto): Promise<void>;
    resumen(user: JwtPayload, dto: ResumenRideDto): Promise<void>;
    reporteConductor(conductorId: string, desde?: string, hasta?: string, limit?: number): Promise<{
        conductor: any;
        resumenes: any;
        conteoEventos: any;
        totalRides: any;
        scorePromedio: string;
    }>;
    conductoresRiesgo(umbral?: number): Promise<any>;
    miTelemetria(user: JwtPayload, limit?: number): Promise<any>;
    exportarCsv(conductorId: string, desde: string | undefined, hasta: string | undefined, res: any): Promise<void>;
}
export declare class TelemetryModule {
}
export {};

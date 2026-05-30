import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/guards/auth.guard';
export declare class CreateVehiculoDto {
    marca: string;
    modelo: string;
    anio: number;
    color: string;
    placa: string;
    capacidadPasajeros: number;
    fotoFrenteUrl?: string;
    fotoInteriorUrl?: string;
    fotoLateralUrl?: string;
    soatNumero?: string;
    soatVence?: string;
    soatUrl?: string;
    revisionTecnicaVence?: string;
    revisionTecnicaUrl?: string;
}
export declare class UpdateVehiculoDto {
    color?: string;
    placa?: string;
    capacidadPasajeros?: number;
    fotoFrenteUrl?: string;
    fotoInteriorUrl?: string;
    fotoLateralUrl?: string;
    soatNumero?: string;
    soatVence?: string;
    soatUrl?: string;
    revisionTecnicaVence?: string;
    revisionTecnicaUrl?: string;
}
export declare class VerificarVehiculoDto {
    verificado: boolean;
    notas?: string;
}
export declare class VehiclesService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    constructor(config: ConfigService);
    getMisVehiculos(conductorAuthId: string): Promise<any>;
    crear(conductorAuthId: string, dto: CreateVehiculoDto): Promise<any>;
    actualizar(conductorAuthId: string, vehiculoId: string, dto: UpdateVehiculoDto): Promise<any>;
    toggleActivo(conductorAuthId: string, vehiculoId: string, activo: boolean): Promise<any>;
    verificarVehiculo(moderadorAuthId: string, vehiculoId: string, dto: VerificarVehiculoDto): Promise<any>;
    getPendientesVerificacion(): Promise<any>;
    private getConductorId;
}
export declare class VehiclesController {
    private readonly vehiclesService;
    constructor(vehiclesService: VehiclesService);
    getMisVehiculos(user: JwtPayload): Promise<any>;
    crear(user: JwtPayload, dto: CreateVehiculoDto): Promise<any>;
    actualizar(user: JwtPayload, id: string, dto: UpdateVehiculoDto): Promise<any>;
    toggleActivo(user: JwtPayload, id: string, body: {
        activo: boolean;
    }): Promise<any>;
    pendientes(): Promise<any>;
    verificar(user: JwtPayload, id: string, dto: VerificarVehiculoDto): Promise<any>;
}
export declare class VehiclesModule {
}

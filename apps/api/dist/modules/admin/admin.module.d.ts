import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/guards/auth.guard';
type UserRole = string;
export declare class CreateRolPrivilegiadoDto {
    email: string;
    role: Extract<UserRole, 'moderador' | 'agente_policia' | 'administrador'>;
    fullName: string;
    badgeNumero?: string;
    unidad?: string;
}
export declare class AdminService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    private supabaseAuth;
    constructor(config: ConfigService);
    getDashboardMetrics(): Promise<{
        usuarios: {
            total: number;
            conductoresActivos: number;
            pasajerosActivos: number;
        };
        rides: {
            completadosHoy: number;
            completadosMes: number;
        };
        finanzas: {
            suscripcionesActivas: number;
            ingresosMesUsd: any;
        };
        seguridad: {
            sosActivadosMes: number;
            incidentesAbiertos: number;
        };
    }>;
    getAuditLog(page?: number, limit?: number, accion?: string): Promise<{
        data: any;
        total: number;
        page: number;
        totalPages: number;
    }>;
    crearRolPrivilegiado(adminAuthId: string, dto: CreateRolPrivilegiadoDto): Promise<{
        message: string;
        userId: any;
        tempPassword: string;
    }>;
    getRolesPrivilegiados(): Promise<any>;
}
export declare class AdminController {
    private readonly adminService;
    constructor(adminService: AdminService);
    metrics(): Promise<{
        usuarios: {
            total: number;
            conductoresActivos: number;
            pasajerosActivos: number;
        };
        rides: {
            completadosHoy: number;
            completadosMes: number;
        };
        finanzas: {
            suscripcionesActivas: number;
            ingresosMesUsd: any;
        };
        seguridad: {
            sosActivadosMes: number;
            incidentesAbiertos: number;
        };
    }>;
    auditLog(page?: number, accion?: string): Promise<{
        data: any;
        total: number;
        page: number;
        totalPages: number;
    }>;
    rolesPrivilegiados(): Promise<any>;
    crearRolPrivilegiado(user: JwtPayload, dto: CreateRolPrivilegiadoDto): Promise<{
        message: string;
        userId: any;
        tempPassword: string;
    }>;
}
export declare class AdminModule {
}
export {};

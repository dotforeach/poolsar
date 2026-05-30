import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../../common/guards/auth.guard';
export declare class UpdateProfileDto {
    fullName?: string;
    phone?: string;
    dateOfBirth?: string;
    avatarUrl?: string;
}
export declare class UpdateConductorProfileDto {
    preferenciaMusica?: boolean;
    preferenciaAc?: boolean;
    preferenciaSilencio?: boolean;
}
export declare class CreateContactoEmergenciaDto {
    nombre: string;
    telefono: string;
    relacion: string;
    esPrincipal?: boolean;
}
export declare class CreateDocumentoDto {
    tipo: string;
    numero: string;
    fechaVencimiento?: string;
    urlFrente: string;
    urlReverso?: string;
    urlSelfie?: string;
}
export declare class VerificarDocumentoDto {
    estado: 'aprobado' | 'rechazado';
    notasRevision?: string;
}
export declare class UsersService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    constructor(config: ConfigService);
    getMiPerfil(authId: string): Promise<any>;
    actualizarPerfil(authId: string, dto: UpdateProfileDto): Promise<any>;
    getContactosEmergencia(authId: string): Promise<any>;
    crearContactoEmergencia(authId: string, dto: CreateContactoEmergenciaDto): Promise<any>;
    eliminarContactoEmergencia(authId: string, contactoId: string): Promise<{
        message: string;
    }>;
    getDocumentos(authId: string): Promise<any>;
    subirDocumento(authId: string, dto: CreateDocumentoDto): Promise<any>;
    verificarDocumento(moderadorAuthId: string, documentoId: string, dto: VerificarDocumentoDto): Promise<any>;
    suspenderCuenta(moderadorAuthId: string, userId: string, motivo: string, permanente?: boolean): Promise<{
        message: string;
    }>;
    reactivarCuenta(moderadorAuthId: string, userId: string): Promise<{
        message: string;
    }>;
    buscarUsuarios(query: string, role?: string): Promise<any>;
    getPerfilPublico(userId: string): Promise<{
        id: any;
        full_name: any;
        avatar_url: any;
        role: any;
        conductores: any;
    }>;
    private getUserId;
}
export declare class UsersController {
    private readonly usersService;
    constructor(usersService: UsersService);
    buscarUsuarios(q?: string, role?: string): Promise<any>;
    perfilPublico(id: string): Promise<{
        id: any;
        full_name: any;
        avatar_url: any;
        role: any;
        conductores: any;
    }>;
    getMiPerfil(user: JwtPayload): Promise<any>;
    actualizarPerfil(user: JwtPayload, dto: UpdateProfileDto): Promise<any>;
    getContactos(user: JwtPayload): Promise<any>;
    crearContacto(user: JwtPayload, dto: CreateContactoEmergenciaDto): Promise<any>;
    eliminarContacto(user: JwtPayload, id: string): Promise<{
        message: string;
    }>;
    getDocumentos(user: JwtPayload): Promise<any>;
    subirDocumento(user: JwtPayload, dto: CreateDocumentoDto): Promise<any>;
    verificarDocumento(user: JwtPayload, id: string, dto: VerificarDocumentoDto): Promise<any>;
    suspender(user: JwtPayload, id: string, body: {
        motivo: string;
        permanente?: boolean;
    }): Promise<{
        message: string;
    }>;
    reactivar(user: JwtPayload, id: string): Promise<{
        message: string;
    }>;
}
export declare class UsersModule {
}

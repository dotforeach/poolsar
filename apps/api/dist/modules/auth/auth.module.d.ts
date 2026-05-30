import { ConfigService } from '@nestjs/config';
type UserRole = string;
export declare class RegisterDto {
    email: string;
    password: string;
    fullName: string;
    role: Extract<UserRole, 'conductor' | 'pasajero'>;
    phone?: string;
}
export declare class LoginDto {
    email: string;
    password: string;
}
export declare class RefreshDto {
    refreshToken: string;
}
export declare class AuthService {
    private readonly config;
    private readonly logger;
    private readonly supabase;
    private supabaseAuth;
    constructor(config: ConfigService);
    /**
     * Registro de conductor o pasajero.
     * 1. Crea el usuario en auth.users de Supabase
     * 2. Crea el registro en public.users con el rol
     * 3. Crea el perfil extendido (conductores o pasajeros)
     * 4. Inyecta el user_role como custom claim en el JWT
     */
    register(dto: RegisterDto): Promise<{
        message: string;
        userId: any;
    }>;
    login(dto: LoginDto): Promise<{
        accessToken: any;
        refreshToken: any;
        expiresIn: any;
        user: {
            id: any;
            publicUserId: any;
            email: any;
            userRole: any;
        };
    }>;
    /**
     * Renovar el access_token usando el refresh_token.
     */
    refresh(dto: RefreshDto): Promise<{
        accessToken: any;
        refreshToken: any;
        expiresIn: any;
    }>;
    logout(accessToken: string): Promise<{
        message: string;
    }>;
}
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    register(dto: RegisterDto): Promise<{
        message: string;
        userId: any;
    }>;
    login(dto: LoginDto): Promise<{
        accessToken: any;
        refreshToken: any;
        expiresIn: any;
        user: {
            id: any;
            publicUserId: any;
            email: any;
            userRole: any;
        };
    }>;
    logoutHandler(body: {
        token?: string;
    }): Promise<{
        message: string;
    }>;
    refresh(dto: RefreshDto): Promise<{
        accessToken: any;
        refreshToken: any;
        expiresIn: any;
    }>;
}
export declare class AuthModule {
}
export {};

import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0 — Módulo Auth
// Login/registro via Supabase Auth + creación de perfil por rol.
// Inyecta el user_role en el JWT para que RolesGuard funcione.
// =============================================================================
import {
  Controller, Post, Body, HttpCode, HttpStatus,
  BadRequestException, UnauthorizedException,
} from '@nestjs/common';
import { Injectable, Logger }       from '@nestjs/common';
import { ConfigService }            from '@nestjs/config';
import { ApiTags, ApiOperation }    from '@nestjs/swagger';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  IsEmail, IsString, IsEnum, IsOptional,
  MinLength, MaxLength,
} from 'class-validator';
import { Public }                   from '../../common/guards/auth.guard';
import { randomBytes }              from 'crypto';
type UserRole = 'conductor' | 'pasajero' | 'admin' | 'policia' | 'empresa' | 'agente_policia' | 'administrador' | 'moderador';

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------
export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString() @MinLength(8) @MaxLength(72)
  password!: string;

  @IsString() @MinLength(2) @MaxLength(100)
  fullName!: string;

  @IsEnum(['conductor', 'pasajero'])
  role!: Extract<UserRole, 'conductor' | 'pasajero'>;

  @IsOptional() @IsString()
  phone?: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString() @MinLength(8)
  password!: string;
}

export class RefreshDto {
  @IsString()
  refreshToken!: string;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class AuthService {
  private readonly logger   = new Logger(AuthService.name);
  private readonly supabase: SupabaseRestClient;
  private supabaseAuth: any;

  constructor(private readonly config: ConfigService) {
    // Cliente REST para queries a PostgREST
    this.supabase = new SupabaseRestClient(this.config);
    // Cliente Supabase original para operaciones de auth.admin
    this.supabaseAuth = createClient(
      this.config.getOrThrow('GOTRUE_URL'),
      this.config.getOrThrow('SERVICE_ROLE_KEY'),
    );
  }

  /**
   * Registro de conductor o pasajero.
   * 1. Crea el usuario en auth.users de Supabase
   * 2. Crea el registro en public.users con el rol
   * 3. Crea el perfil extendido (conductores o pasajeros)
   * 4. Inyecta el user_role como custom claim en el JWT
   */
  async register(dto: RegisterDto) {
    const gotrueUrl = this.config.getOrThrow('GOTRUE_URL');
    const serviceKey  = this.config.getOrThrow('SERVICE_ROLE_KEY');

    // 1. Crear usuario en GoTrue via fetch directo
    const gotrueRes = await fetch(`${gotrueUrl}/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceKey}`,
        'apikey': serviceKey,
      },
      body: JSON.stringify({
        email:         dto.email,
        password:      dto.password,
        email_confirm: true,
        app_metadata:  { user_role: dto.role },
        user_metadata: { full_name: dto.fullName, phone: dto.phone },
      }),
    });
    const gotrueText = await gotrueRes.text();
    if (!gotrueRes.ok) {
      const gotrueErr = gotrueText ? JSON.parse(gotrueText) : { msg: 'Error GoTrue' };
      if ((gotrueErr.msg || '').includes('already registered') || gotrueRes.status === 422) {
        throw new BadRequestException('El email ya está registrado.');
      }
      throw new BadRequestException(gotrueErr.msg || 'Error creando usuario.');
    }
    const authData = JSON.parse(gotrueText);

    try {
      // 2. Crear registro en public.users
      const { data: publicUser, error: userError } = await this.supabase
        .from('users')
        .insert({
          auth_id:    authData.id,
          role:       dto.role,
          email:      dto.email,
          full_name:  dto.fullName,
          phone:      dto.phone ?? null,
          account_status: 'activo',
        })
        .select()
        .single();
      if (userError) throw new Error(userError.message);

      // 3. Crear perfil extendido
      if (dto.role === 'conductor') {
        await this.supabase.from('conductores').insert({ user_id: publicUser.id });
      } else {
        await this.supabase.from('pasajeros').insert({ user_id: publicUser.id });
      }

      // 4. Crear suscripción Free automáticamente para conductores
      if (dto.role === 'conductor') {
        const { data: planFree } = await this.supabase
          .from('planes').select('id').eq('tipo', 'free').single();
        if (planFree) {
          const now = new Date();
          const fin = new Date(now.getFullYear(), now.getMonth() + 1, 0);
          await this.supabase.from('suscripciones').insert({
            conductor_id:     publicUser.id,
            plan_tipo:        'free',
            rides_disponibles: 8,
            rides_usados:      0,
            periodo_inicio:   now.toISOString().split('T')[0],
            periodo_fin:      fin.toISOString().split('T')[0],
            estado:           'activa',
            metodo_pago:      'ninguno',
            monto:            0,
          });
        }
      }

      this.logger.log(`Nuevo usuario registrado: ${dto.email} (${dto.role})`);
      return { message: 'Usuario registrado exitosamente.', userId: authData.id };

    } catch (err: any) {
      // Rollback: eliminar usuario de GoTrue si falla la DB
      await fetch(`${gotrueUrl}/admin/users/${authData.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${serviceKey}`, 'apikey': serviceKey },
      });
      throw new BadRequestException(err.message || 'Error creando perfil de usuario.');
    }
  }

  /**
   * Registro de pasajero iniciado desde el bot de WhatsApp — no hay email/password,
   * el número de WhatsApp es la identidad. Mismo flujo de 3 pasos que register(),
   * con email sintético y password aleatoria (el usuario nunca hace login por email).
   */
  async registrarPasajeroDesdeWhatsapp(telefono: string, nombreCompleto: string): Promise<{ authId: string; userId: string }> {
    const gotrueUrl  = this.config.getOrThrow('GOTRUE_URL');
    const serviceKey = this.config.getOrThrow('SERVICE_ROLE_KEY');
    const email       = `wa-${telefono.replace(/[^\d]/g, '')}@bot.poolsar.app`;

    const gotrueRes = await fetch(`${gotrueUrl}/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceKey}`,
        'apikey': serviceKey,
      },
      body: JSON.stringify({
        email,
        password:      randomBytes(24).toString('hex'),
        phone:         telefono,
        email_confirm: true,
        app_metadata:  { user_role: 'pasajero' },
        user_metadata: { full_name: nombreCompleto, origen: 'whatsapp_bot' },
      }),
    });
    const gotrueText = await gotrueRes.text();
    if (!gotrueRes.ok) {
      const gotrueErr = gotrueText ? JSON.parse(gotrueText) : { msg: 'Error GoTrue' };
      throw new BadRequestException(gotrueErr.msg || 'Error creando usuario.');
    }
    const authData = JSON.parse(gotrueText);

    try {
      const { data: publicUser, error: userError } = await this.supabase
        .from('users')
        .insert({
          auth_id:        authData.id,
          role:           'pasajero',
          email,
          phone:          telefono,
          phone_verified: true,
          full_name:      nombreCompleto,
          account_status: 'activo',
        })
        .select()
        .single();
      if (userError) throw new Error(userError.message);

      await this.supabase.from('pasajeros').insert({ user_id: publicUser.id });

      this.logger.log(`Nuevo pasajero registrado vía WhatsApp: ${telefono}`);
      return { authId: authData.id, userId: publicUser.id };
    } catch (err: any) {
      // Rollback: eliminar usuario de GoTrue si falla la creación del perfil
      await fetch(`${gotrueUrl}/admin/users/${authData.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${serviceKey}`, 'apikey': serviceKey },
      });
      throw new BadRequestException(err.message || 'Error creando perfil de usuario.');
    }
  }

  /**
   * Resuelve si un número de teléfono ya tiene cuenta — usado por el bot de WhatsApp
   * para decidir entre onboarding y continuar directo al flujo de pedir ride.
   */
  async buscarPorTelefono(telefono: string): Promise<{ authId: string; userId: string } | null> {
    const { data } = await this.supabase
      .from('users')
      .select('id, auth_id')
      .eq('phone', telefono)
      .single();
    return data ? { authId: data.auth_id, userId: data.id } : null;
  }

  async login(dto: LoginDto) {
    // Llamar directamente a GoTrue (supabase-js agrega /auth/v1 automaticamente)
    const gotrueUrl = this.config.getOrThrow('GOTRUE_URL');
    const gotrueRes = await fetch(`${gotrueUrl}/token?grant_type=password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: dto.email, password: dto.password }),
    });
    const gotrueText = await gotrueRes.text();
    const gotrueData = JSON.parse(gotrueText) as any;
    if (!gotrueRes.ok || !gotrueData.access_token) {
      throw new UnauthorizedException('Email o contrasena incorrectos.');
    }
    const data = {
      user:    {
        id:           gotrueData.user?.id,
        email:        gotrueData.user?.email,
        app_metadata: gotrueData.user?.app_metadata,
      },
      session: {
        access_token:  gotrueData.access_token,
        refresh_token: gotrueData.refresh_token,
        expires_in:    gotrueData.expires_in,
      },
    };
    const error = null;

    // Obtener public.users.id — necesario para filtros de notificaciones Realtime
    const { data: publicUser } = await this.supabase
      .from('users')
      .select('id')
      .eq('auth_id', data.user.id)
      .single();

    return {
      accessToken:  data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresIn:    data.session.expires_in,
      user: {
        id:           data.user.id,          // auth_id — para el JWT sub
        publicUserId: publicUser?.id ?? null, // public.users.id — para notificaciones
        email:        data.user.email,
        userRole:     data.user.app_metadata['user_role'],
      },
    };
  }

  /**
   * Renovar el access_token usando el refresh_token.
   */
  async refresh(dto: RefreshDto) {
    const supabaseUrl = this.config.getOrThrow('GOTRUE_URL');
    const res = await fetch(`${supabaseUrl}/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: dto.refreshToken }),
    });
    if (!res.ok) throw new UnauthorizedException('Refresh token inválido o expirado.');
    const data = await res.json() as any;
    if (!data.access_token) throw new UnauthorizedException('Refresh token inválido o expirado.');
    return {
      accessToken:  data.access_token,
      refreshToken: data.refresh_token,
      expiresIn:    data.expires_in,
    };
  }
  async logout(accessToken: string) {
    const supabaseUrl = this.config.getOrThrow('GOTRUE_URL');
    await fetch(`${supabaseUrl}/logout`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${accessToken}` },
    }).catch(() => {});
    return { message: 'Sesión cerrada exitosamente.' };
  }
}
// ---------------------------------------------------------------------------
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registro de conductor o pasajero' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login con email y contraseña' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('logout')
  @ApiOperation({ summary: 'Cerrar sesión' })
  logoutHandler(@Body() body: { token?: string }) {
    return this.authService.logout(body.token ?? '');
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renovar access token' })
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto);
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
import { Module } from '@nestjs/common';

@Module({
  controllers: [AuthController],
  providers:   [AuthService],
  exports:     [AuthService],
})
export class AuthModule {}

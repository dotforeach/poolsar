import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar (monolito) — Módulo Auth
// Login/registro con credenciales propias (auth_credentials) + perfil por rol.
// Emite el user_role dentro del JWT (app_metadata) para que RolesGuard funcione.
// Sustituye a GoTrue: ver credentials.service.ts y token.service.ts.
// =============================================================================
import {
  Controller, Get, Post, Body, Res, HttpCode, HttpStatus, UseGuards,
  BadRequestException, UnauthorizedException,
} from '@nestjs/common';
import { Injectable, Logger }       from '@nestjs/common';
import { ConfigService }            from '@nestjs/config';
import { ApiTags, ApiOperation }    from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { JwtModule }                from '@nestjs/jwt';
import {
  IsEmail, IsString, IsEnum, IsOptional,
  MinLength, MaxLength,
} from 'class-validator';
import { Public }                   from '../../common/guards/auth.guard';
import { createHash, randomBytes }  from 'crypto';
import {
  CredentialsService, EmailTakenError, normalizeEmail,
} from './credentials.service';
import { TokenService }             from './token.service';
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

export class LogoutDto {
  /** Refresh token de la sesión a cerrar. */
  @IsOptional() @IsString()
  refreshToken?: string;

  /** Legado: antes era el access token (GoTrue). Se ignora. */
  @IsOptional() @IsString()
  token?: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @IsString() @MinLength(20) @MaxLength(200)
  token!: string;

  @IsString() @MinLength(8) @MaxLength(72)
  password!: string;
}


// ---------------------------------------------------------------------------
// Página de restablecimiento de contraseña (la abre el enlace del correo).
// HTML autocontenido: el token se lee en el navegador desde la URL y se envía por
// POST; nunca se imprime en el HTML. CSP estricta y sin referrer para no filtrarlo.
// ---------------------------------------------------------------------------
const RESET_PAGE = `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Restablecer contraseña — Poolsar</title>
<style>
  *{box-sizing:border-box} body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f3f4f6;font:16px/1.4 system-ui,sans-serif;color:#111827}
  main{width:100%;max-width:380px;margin:16px;background:#fff;border-radius:16px;padding:28px;box-shadow:0 1px 3px rgba(0,0,0,.1)}
  h1{font-size:22px;margin:0 0 4px} p{color:#6b7280;margin:0 0 20px;font-size:14px}
  label{display:block;font-size:13px;font-weight:600;margin:14px 0 6px}
  input{width:100%;padding:12px;border:1px solid #d1d5db;border-radius:10px;font-size:16px}
  button{width:100%;margin-top:20px;padding:13px;border:0;border-radius:10px;background:#111827;color:#fff;font-size:16px;font-weight:600;cursor:pointer}
  button:disabled{opacity:.5} .msg{margin-top:14px;font-size:14px;padding:10px 12px;border-radius:10px;display:none}
  .err{background:#fef2f2;color:#b91c1c;display:block} .ok{background:#ecfdf5;color:#047857;display:block}
</style></head><body><main>
<h1>Nueva contraseña</h1><p>Elige una contraseña de al menos 8 caracteres.</p>
<form id="f" autocomplete="off">
  <label for="p1">Contraseña nueva</label><input id="p1" type="password" minlength="8" maxlength="72" required autocomplete="new-password">
  <label for="p2">Repite la contraseña</label><input id="p2" type="password" minlength="8" maxlength="72" required autocomplete="new-password">
  <button id="b" type="submit">Guardar contraseña</button>
  <div id="m" class="msg" role="status"></div>
</form></main>
<script>
(function(){
  var token = new URLSearchParams(location.search).get('token') || '';
  var f = document.getElementById('f'), m = document.getElementById('m'), b = document.getElementById('b');
  function say(t, ok){ m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'err'); }
  if (!token) { say('El enlace no es válido. Solicita uno nuevo desde la app.', false); b.disabled = true; }
  history.replaceState(null, '', location.pathname); // saca el token de la barra de direcciones
  f.addEventListener('submit', function(e){
    e.preventDefault();
    var p1 = document.getElementById('p1').value, p2 = document.getElementById('p2').value;
    if (p1 !== p2) return say('Las contraseñas no coinciden.', false);
    b.disabled = true;
    fetch('/api/v1/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token, password: p1 }) })
      .then(function(r){ return r.json().then(function(j){ return { ok: r.ok, j: j, s: r.status }; }); })
      .then(function(x){
        if (x.ok) { say('Listo. Ya puedes iniciar sesión con tu contraseña nueva.', true); f.reset(); return; }
        say(x.s === 429 ? 'Demasiados intentos. Espera un momento.' : (x.j.message || 'El enlace es inválido o expiró.'), false); b.disabled = false;
      })
      .catch(function(){ say('Error de conexión. Intenta de nuevo.', false); b.disabled = false; });
  });
})();
</script></body></html>`;

/** Parte de la respuesta de Fastify que usa la página (evita depender de `fastify` directamente). */
interface HtmlReply {
  type(contentType: string): HtmlReply;
  header(name: string, value: string): HtmlReply;
  send(body: string): unknown;
}

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hora
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------
@Injectable()
export class AuthService {
  private readonly logger   = new Logger(AuthService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(
    private readonly config:      ConfigService,
    private readonly credentials: CredentialsService,
    private readonly tokens:      TokenService,
  ) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  /**
   * Registro de conductor o pasajero.
   * 1. Crea las credenciales (auth_credentials) con el rol en app_metadata
   * 2. Crea el registro en public.users con el rol
   * 3. Crea el perfil extendido (conductores o pasajeros)
   * (El plan Free de los conductores lo crea un trigger de la BD.)
   * Si algún paso falla se borran las credenciales (no quedan cuentas huérfanas).
   */
  async register(dto: RegisterDto) {
    let authId: string;
    try {
      const cred = await this.credentials.create({
        email:        dto.email,
        password:     dto.password,
        phone:        dto.phone,
        appMetadata:  { user_role: dto.role },
        userMetadata: { full_name: dto.fullName, phone: dto.phone },
      });
      authId = cred.auth_id;
    } catch (err: any) {
      if (err instanceof EmailTakenError) throw new BadRequestException('El email ya está registrado.');
      this.logger.error(`Error creando credenciales: ${err.message}`);
      throw new BadRequestException('Error creando usuario.');
    }

    try {
      // 2. Crear registro en public.users
      const { data: publicUser, error: userError } = await this.supabase
        .from('users')
        .insert({
          auth_id:    authId,
          role:       dto.role,
          email:      normalizeEmail(dto.email),
          full_name:  dto.fullName,
          phone:      dto.phone ?? null,
          account_status: 'activo',
        })
        .select()
        .single();
      if (userError || !publicUser) throw new Error(userError?.message ?? 'No se pudo crear el usuario.');

      // 3. Crear perfil extendido
      if (dto.role === 'conductor') {
        const { data: conductor, error: cError } = await this.supabase
          .from('conductores').insert({ user_id: publicUser.id }).select().single();
        if (cError || !conductor) throw new Error(cError?.message ?? 'No se pudo crear el perfil de conductor.');

        // El plan Free lo crea el trigger trg_crear_suscripcion_free (migración 013).
      } else {
        const { error: pError } = await this.supabase.from('pasajeros').insert({ user_id: publicUser.id });
        if (pError) throw new Error(pError.message);
      }

      this.logger.log(`Nuevo usuario registrado: ${dto.email} (${dto.role})`);
      return { message: 'Usuario registrado exitosamente.', userId: authId };

    } catch (err: any) {
      // Rollback: eliminar las credenciales si falla la creación del perfil
      await this.credentials.remove(authId);
      throw new BadRequestException(err.message || 'Error creando perfil de usuario.');
    }
  }

  /**
   * Registro de pasajero iniciado desde el bot de WhatsApp — no hay email/password,
   * el número de WhatsApp es la identidad. Mismo flujo de 3 pasos que register(),
   * con email sintético y password aleatoria (el usuario nunca hace login por email).
   */
  async registrarPasajeroDesdeWhatsapp(telefono: string, nombreCompleto: string): Promise<{ authId: string; userId: string }> {
    const email = `wa-${telefono.replace(/[^\d]/g, '')}@bot.poolsar.app`;

    let authId: string;
    try {
      const cred = await this.credentials.create({
        email,
        password:     randomBytes(24).toString('hex'),
        phone:        telefono,
        appMetadata:  { user_role: 'pasajero' },
        userMetadata: { full_name: nombreCompleto, origen: 'whatsapp_bot' },
      });
      authId = cred.auth_id;
    } catch (err: any) {
      throw new BadRequestException(err.message || 'Error creando usuario.');
    }

    try {
      const { data: publicUser, error: userError } = await this.supabase
        .from('users')
        .insert({
          auth_id:        authId,
          role:           'pasajero',
          email,
          phone:          telefono,
          phone_verified: true,
          full_name:      nombreCompleto,
          account_status: 'activo',
        })
        .select()
        .single();
      if (userError || !publicUser) throw new Error(userError?.message ?? 'No se pudo crear el usuario.');

      await this.supabase.from('pasajeros').insert({ user_id: publicUser.id });

      this.logger.log(`Nuevo pasajero registrado vía WhatsApp: ${telefono}`);
      return { authId, userId: publicUser.id };
    } catch (err: any) {
      // Rollback: eliminar las credenciales si falla la creación del perfil
      await this.credentials.remove(authId);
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
    const cred = await this.credentials.verify(dto.email, dto.password);
    if (!cred) throw new UnauthorizedException('Email o contrasena incorrectos.');

    // Obtener public.users.id — necesario para filtros de notificaciones en tiempo real
    const { data: publicUser } = await this.supabase
      .from('users')
      .select('id')
      .eq('auth_id', cred.auth_id)
      .single();

    const session = await this.tokens.issue(cred);

    return {
      accessToken:  session.accessToken,
      refreshToken: session.refreshToken,
      expiresIn:    session.expiresIn,
      user: {
        id:           cred.auth_id,           // auth_id — para el JWT sub
        publicUserId: publicUser?.id ?? null, // public.users.id — para notificaciones
        email:        cred.email,
        userRole:     cred.app_metadata['user_role'],
      },
    };
  }

  /** Renueva el access token. El refresh token se rota: el anterior deja de valer. */
  async refresh(dto: RefreshDto) {
    return this.tokens.rotate(dto.refreshToken);
  }

  async logout(dto: LogoutDto) {
    if (dto.refreshToken) await this.tokens.revoke(dto.refreshToken);
    return { message: 'Sesión cerrada exitosamente.' };
  }

  // ---------------------------------------------------------------------------
  // Recuperación de contraseña
  // ---------------------------------------------------------------------------
  /** Responde siempre igual exista o no el email, para no revelar qué cuentas existen. */
  async forgotPassword(dto: ForgotPasswordDto) {
    const generic = { message: 'Si el email está registrado, recibirás un enlace para restablecer tu contraseña.' };
    const cred = await this.credentials.findByEmail(dto.email);
    if (!cred || cred.email.endsWith('@bot.poolsar.app')) return generic;

    const token = randomBytes(32).toString('base64url');
    const { error } = await this.supabase.from('auth_password_resets').insert({
      auth_id:    cred.auth_id,
      token_hash: sha256(token),
      expires_at: new Date(Date.now() + RESET_TTL_MS).toISOString(),
    });
    if (error) {
      this.logger.error(`No se pudo crear el reset: ${error.message}`);
      return generic;
    }

    // Por defecto el enlace abre la página que sirve esta misma API (GET /auth/reset-password).
    const publicApi = this.config.get<string>('API_PUBLIC_URL', 'http://localhost:4001').replace(/\/$/, '');
    const base = this.config.get<string>('PASSWORD_RESET_URL', `${publicApi}/api/v1/auth/reset-password`);
    await this.enviarCorreoReset(cred.email, `${base}${base.includes('?') ? '&' : '?'}token=${token}`);
    return generic;
  }

  async resetPassword(dto: ResetPasswordDto) {
    // UPDATE condicional: un mismo token no puede usarse dos veces ni en paralelo.
    const { data: reset } = await this.supabase.from('auth_password_resets')
      .update({ used_at: new Date().toISOString() })
      .eq('token_hash', sha256(dto.token))
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .select('auth_id')
      .single();
    if (!reset) throw new BadRequestException('El enlace es inválido o expiró.');

    await this.credentials.setPassword(reset.auth_id, dto.password);
    await this.tokens.revokeAll(reset.auth_id); // cierra todas las sesiones abiertas
    return { message: 'Contraseña actualizada. Inicia sesión con la nueva.' };
  }

  private async enviarCorreoReset(to: string, link: string): Promise<void> {
    const apiKey = this.config.get<string>('RESEND_API_KEY');
    if (!apiKey) {
      // Desarrollo sin proveedor de correo: el enlace queda en el log del servidor.
      this.logger.warn(`RESEND_API_KEY no configurada. Enlace de restablecimiento para ${to}: ${link}`);
      return;
    }
    try {
      const { Resend } = await import('resend');
      await new Resend(apiKey).emails.send({
        from:    this.config.get<string>('RESEND_FROM_EMAIL', 'noreply@poolsar.app'),
        to,
        subject: 'Restablece tu contraseña de Poolsar',
        html:    `<p>Recibimos una solicitud para restablecer tu contraseña.</p>
                  <p><a href="${link}">Elegir una contraseña nueva</a></p>
                  <p>El enlace vence en 1 hora. Si no fuiste tú, ignora este correo.</p>`,
      });
    } catch (err) {
      this.logger.error(`Error enviando correo de restablecimiento a ${to}:`, err);
    }
  }
}
// ---------------------------------------------------------------------------
// Rate limiting: el guard de throttler solo se aplica a este controlador.
// Los límites por IP requieren TRUST_PROXY_HOPS tras Caddy (ver main.ts).
// ---------------------------------------------------------------------------
const AUTH_LIMITS = { short: { limit: 5, ttl: 1000 }, medium: { limit: 10, ttl: 10_000 }, long: { limit: 30, ttl: 60_000 } };

@ApiTags('Auth')
@Controller('auth')
@UseGuards(ThrottlerGuard)
@Throttle(AUTH_LIMITS)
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
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cerrar sesión (revoca el refresh token)' })
  logoutHandler(@Body() dto: LogoutDto) {
    return this.authService.logout(dto);
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renovar access token' })
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto);
  }

  @Post('forgot-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle({ short: { limit: 2, ttl: 1000 }, medium: { limit: 3, ttl: 10_000 }, long: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Envía un enlace para restablecer la contraseña' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Get('reset-password')
  @Public()
  @ApiOperation({ summary: 'Página para elegir la contraseña nueva (enlace del correo)' })
  resetPasswordPage(@Res() reply: HtmlReply) {
    return reply
      .type('text/html; charset=utf-8')
      .header('Cache-Control', 'no-store')
      .header('Referrer-Policy', 'no-referrer')
      .header('X-Frame-Options', 'DENY')
      .header('Content-Security-Policy',
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'")
      .send(RESET_PAGE);
  }

  @Post('reset-password')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Establece una contraseña nueva con el token del correo' })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }
}

// ---------------------------------------------------------------------------
// Module
// ---------------------------------------------------------------------------
import { Module } from '@nestjs/common';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret:      c.getOrThrow<string>('JWT_SECRET'),
        signOptions: { algorithm: 'HS256' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers:   [AuthService, CredentialsService, TokenService],
  exports:     [AuthService, CredentialsService, TokenService],
})
export class AuthModule {}

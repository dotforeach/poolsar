// Integración HTTP de punta a punta de la autenticación propia contra PostgreSQL real:
// registro → login → ruta protegida → rotación de refresh → recuperación de contraseña.
// Corre solo con TEST_DATABASE_URL (docker compose up -d && pnpm db:migrate && pnpm db:seed):
//   TEST_DATABASE_URL=postgresql://poolsar:<pw>@localhost:5436/poolsar pnpm --filter @poolsar/api test -- auth.integration
import { Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ValidationPipe } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { JwtService } from '@nestjs/jwt';
import { SupabaseRestClient, closeDbPools } from '../../common/supabase-rest.client';
import { GlobalExceptionFilter } from '../../common/filters/global-exception.filter';
import { AuthModule } from './auth.module';
import { UsersModule } from '../users/users.module';
import { AdminModule } from '../admin/admin.module';

const url = process.env['TEST_DATABASE_URL'];
const suite = url ? describe : describe.skip;

const JWT_SECRET = 'test-secret-de-al-menos-32-caracteres-xxxxx';
const PASSWORD = 'Poolsar@2025!';
const run = Date.now();
const email = (n: string) => `it-${n}-${run}@poolsar.test`;

async function boot(throttle: 'off' | 'on'): Promise<NestFastifyApplication> {
  process.env['DATABASE_URL'] = url;
  process.env['JWT_SECRET'] = JWT_SECRET;
  delete process.env['RESEND_API_KEY'];
  const builder = Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      ThrottlerModule.forRoot([
        { name: 'short', ttl: 1000, limit: 10 },
        { name: 'medium', ttl: 10000, limit: 50 },
        { name: 'long', ttl: 60000, limit: 200 },
      ]),
      AuthModule, UsersModule, AdminModule,
    ],
  });
  if (throttle === 'off') builder.overrideGuard(ThrottlerGuard).useValue({ canActivate: () => true });
  const mod = await builder.compile();
  const app = mod.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.setGlobalPrefix('api/v1');
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

suite('Auth propia (HTTP + Postgres)', () => {
  let app: NestFastifyApplication;
  let db: SupabaseRestClient;

  const post = (path: string, payload: object, token?: string) =>
    app.inject({ method: 'POST', url: `/api/v1${path}`, payload, headers: token ? { authorization: `Bearer ${token}` } : {} });
  const get = (path: string, token?: string) =>
    app.inject({ method: 'GET', url: `/api/v1${path}`, headers: token ? { authorization: `Bearer ${token}` } : {} });
  const login = (e: string, p = PASSWORD) => post('/auth/login', { email: e, password: p });

  beforeAll(async () => {
    app = await boot('off');
    db = new SupabaseRestClient({ getOrThrow: () => url } as any);
  });
  afterAll(async () => {
    // audit_log referencia a users sin cascada: se borra primero lo creado por las pruebas
    const { data: ids } = await db.from('users').select('id').like('email', 'it-*@poolsar.test');
    if (ids?.length) await db.from('audit_log').delete().in('usuario_id', ids.map((u: any) => u.id));
    await db.from('users').delete().like('email', 'it-*@poolsar.test');
    await db.from('auth_credentials').delete().like('email', 'it-*@poolsar.test');
    await app.close();
    await closeDbPools();
  });

  describe('registro', () => {
    it('crea credenciales, usuario, perfil de conductor y plan Free (trigger) ligado al conductor', async () => {
      const r = await post('/auth/register', { email: email('cond'), password: PASSWORD, fullName: 'Cond Test', role: 'conductor' });
      expect(r.statusCode).toBe(201);
      const authId = r.json().userId;

      const { data: cred } = await db.from('auth_credentials').select('*').eq('auth_id', authId).single();
      expect(cred.password_hash).toMatch(/^\$2[aby]\$12\$/);
      expect(cred.password_hash).not.toContain(PASSWORD);
      expect(cred.app_metadata).toEqual({ user_role: 'conductor' });

      const { data: user } = await db.from('users').select('id, role').eq('auth_id', authId).single();
      expect(user.role).toBe('conductor');
      const { data: cond } = await db.from('conductores').select('id').eq('user_id', user.id).single();
      expect(cond).toBeTruthy();
      const { data: subs } = await db.from('suscripciones').select('plan_tipo, estado').eq('conductor_id', cond.id);
      expect(subs).toEqual([{ plan_tipo: 'free', estado: 'activa' }]);
    });

    it('rechaza el mismo email aunque cambien las mayúsculas', async () => {
      const r = await post('/auth/register', { email: email('cond').toUpperCase(), password: PASSWORD, fullName: 'Otro', role: 'pasajero' });
      expect(r.statusCode).toBe(400);
      expect(r.json().message).toMatch(/ya está registrado/);
    });

    it('valida el cuerpo (contraseña corta, campos extra)', async () => {
      expect((await post('/auth/register', { email: email('x'), password: '123', fullName: 'X', role: 'pasajero' })).statusCode).toBe(400);
      expect((await post('/auth/register', { email: email('x'), password: PASSWORD, fullName: 'X', role: 'administrador' })).statusCode).toBe(400);
      expect((await post('/auth/register', { email: email('x'), password: PASSWORD, fullName: 'X', role: 'pasajero', isAdmin: true })).statusCode).toBe(400);
    });

    it('no deja cuentas huérfanas si falla el perfil', async () => {
      const dupPhone = '+50755500099';
      await post('/auth/register', { email: email('p1'), password: PASSWORD, fullName: 'P1', role: 'pasajero', phone: dupPhone });
      const r = await post('/auth/register', { email: email('p2'), password: PASSWORD, fullName: 'P2', role: 'pasajero', phone: dupPhone });
      // si el teléfono es único la segunda falla; si no, ambas existen: en los dos casos no hay credenciales sin usuario
      const { data: creds } = await db.from('auth_credentials').select('auth_id').like('email', `it-p%-${run}@poolsar.test`);
      for (const c of creds) {
        const { data: u } = await db.from('users').select('id').eq('auth_id', c.auth_id).single();
        expect(u).toBeTruthy();
      }
      expect([201, 400]).toContain(r.statusCode);
    });
  });

  describe('login y token', () => {
    it('devuelve access + refresh y un JWT con la forma que espera el guard', async () => {
      const r = await login(email('cond'));
      expect(r.statusCode).toBe(200);
      const b = r.json();
      expect(b.expiresIn).toBe(3600);
      expect(b.user.userRole).toBe('conductor');
      expect(b.user.publicUserId).toEqual(expect.any(String));

      const claims = new JwtService({ secret: JWT_SECRET }).verify(b.accessToken);
      expect(claims).toEqual(expect.objectContaining({
        sub: b.user.id, email: email('cond'), aud: 'authenticated', role: 'authenticated',
        app_metadata: { user_role: 'conductor' },
      }));
    });

    it('rechaza contraseña errónea y usuario inexistente con el mismo mensaje', async () => {
      const a = await login(email('cond'), 'ContraseñaIncorrecta1');
      const b = await login('nadie@poolsar.test');
      expect(a.statusCode).toBe(401);
      expect(b.statusCode).toBe(401);
      expect(a.json().message).toBe(b.json().message);
    });

    it('el email no distingue mayúsculas al iniciar sesión', async () => {
      expect((await login(email('cond').toUpperCase())).statusCode).toBe(200);
    });

    it('un usuario sembrado con hash bcrypt cost 10 (formato GoTrue) puede entrar', async () => {
      const r = await login('admin1@poolsar.dev');
      expect(r.statusCode).toBe(200);
      expect(r.json().user.userRole).toBe('administrador');
    });

    it('banned_until bloquea el login', async () => {
      const { data: cred } = await db.from('auth_credentials').select('auth_id').eq('email', email('cond')).single();
      await db.from('auth_credentials').update({ banned_until: new Date(Date.now() + 3600_000).toISOString() }).eq('auth_id', cred.auth_id);
      expect((await login(email('cond'))).statusCode).toBe(401);
      await db.from('auth_credentials').update({ banned_until: null }).eq('auth_id', cred.auth_id);
      expect((await login(email('cond'))).statusCode).toBe(200);
    });
  });

  describe('ruta protegida', () => {
    it('acepta el access token y devuelve el perfil propio', async () => {
      const { accessToken } = (await login(email('cond'))).json();
      const r = await get('/users/me', accessToken);
      expect(r.statusCode).toBe(200);
      expect(r.json()).toEqual(expect.objectContaining({ email: email('cond'), role: 'conductor' }));
      expect(r.json().conductores).toHaveLength(1);
      expect(r.json().suscripciones).toHaveLength(1);
    });

    it('rechaza sin token, token manipulado, firmado con otro secreto, expirado y alg=none', async () => {
      const { accessToken } = (await login(email('cond'))).json();
      expect((await get('/users/me')).statusCode).toBe(401);
      expect((await get('/users/me', accessToken.slice(0, -3) + 'abc')).statusCode).toBe(401);

      const ajeno = new JwtService({ secret: 'otro-secreto-distinto-de-32-caracteres!!' }).sign({ sub: 'x', app_metadata: { user_role: 'administrador' } });
      expect((await get('/users/me', ajeno)).statusCode).toBe(401);

      const expirado = new JwtService({ secret: JWT_SECRET }).sign({ sub: 'x', app_metadata: { user_role: 'conductor' } }, { expiresIn: -10 });
      expect((await get('/users/me', expirado)).statusCode).toBe(401);

      const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
      const none = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: 'x', app_metadata: { user_role: 'administrador' } })}.`;
      expect((await get('/users/me', none)).statusCode).toBe(401);
    });

    it('RolesGuard: un conductor no entra a rutas de administrador', async () => {
      const { accessToken } = (await login(email('cond'))).json();
      expect((await get('/admin/roles-privilegiados', accessToken)).statusCode).toBe(403);
    });
  });

  describe('refresh tokens', () => {
    it('rota: el nuevo funciona y el anterior queda inválido', async () => {
      const first = (await login(email('cond'))).json();
      const second = await post('/auth/refresh', { refreshToken: first.refreshToken });
      expect(second.statusCode).toBe(200);
      expect(second.json().refreshToken).not.toBe(first.refreshToken);
      expect((await get('/users/me', second.json().accessToken)).statusCode).toBe(200);
    });

    it('reutilizar un refresh ya rotado revoca toda la familia (detección de robo)', async () => {
      const first = (await login(email('cond'))).json();
      const second = (await post('/auth/refresh', { refreshToken: first.refreshToken })).json();
      // el atacante reintenta con el token viejo...
      expect((await post('/auth/refresh', { refreshToken: first.refreshToken })).statusCode).toBe(401);
      // ...y el token legítimo más reciente también queda revocado
      expect((await post('/auth/refresh', { refreshToken: second.refreshToken })).statusCode).toBe(401);
    });

    it('dos rotaciones concurrentes del mismo token: solo una gana', async () => {
      const { refreshToken } = (await login(email('cond'))).json();
      const [a, b] = await Promise.all([
        post('/auth/refresh', { refreshToken }),
        post('/auth/refresh', { refreshToken }),
      ]);
      expect([a.statusCode, b.statusCode].sort()).toEqual([200, 401]);
    });

    it('la sesión de otro dispositivo no se afecta al cerrar una', async () => {
      const dev1 = (await login(email('cond'))).json();
      const dev2 = (await login(email('cond'))).json();
      await post('/auth/logout', { refreshToken: dev1.refreshToken });
      expect((await post('/auth/refresh', { refreshToken: dev1.refreshToken })).statusCode).toBe(401);
      expect((await post('/auth/refresh', { refreshToken: dev2.refreshToken })).statusCode).toBe(200);
    });

    it('rechaza basura', async () => {
      expect((await post('/auth/refresh', { refreshToken: 'no-es-un-token' })).statusCode).toBe(401);
      expect((await post('/auth/refresh', {})).statusCode).toBe(400);
    });

    it('guarda solo el hash del refresh token', async () => {
      const { refreshToken } = (await login(email('cond'))).json();
      const { data } = await db.from('auth_refresh_tokens').select('token_hash').eq('token_hash', refreshToken);
      expect(data).toEqual([]);
    });
  });

  describe('recuperación de contraseña', () => {
    const captured: string[] = [];
    let spy: jest.SpyInstance;
    beforeEach(() => {
      captured.length = 0;
      spy = jest.spyOn(Logger.prototype, 'warn').mockImplementation((m: any) => { captured.push(String(m)); });
    });
    afterEach(() => spy.mockRestore());
    const tokenFromLog = () => /token=([\w-]+)/.exec(captured.join('\n'))?.[1];

    it('responde igual exista o no el email, y solo genera enlace si existe', async () => {
      const real = await post('/auth/forgot-password', { email: email('cond') });
      const tokenReal = tokenFromLog();
      captured.length = 0;
      const fake = await post('/auth/forgot-password', { email: 'nadie@poolsar.test' });
      expect(real.statusCode).toBe(200);
      expect(fake.json()).toEqual(real.json());
      expect(tokenReal).toBeTruthy();
      expect(tokenFromLog()).toBeUndefined();
    });

    it('flujo completo: nueva contraseña, token de un solo uso, sesiones previas cerradas', async () => {
      const session = (await login(email('cond'))).json();
      await post('/auth/forgot-password', { email: email('cond') });
      const token = tokenFromLog()!;

      const nueva = 'NuevaClave#2026';
      expect((await post('/auth/reset-password', { token, password: nueva })).statusCode).toBe(200);

      expect((await login(email('cond'), PASSWORD)).statusCode).toBe(401);
      expect((await login(email('cond'), nueva)).statusCode).toBe(200);
      expect((await post('/auth/refresh', { refreshToken: session.refreshToken })).statusCode).toBe(401);
      // un solo uso
      expect((await post('/auth/reset-password', { token, password: 'OtraClave#2026' })).statusCode).toBe(400);
    });

    it('rechaza token inventado y token expirado', async () => {
      expect((await post('/auth/reset-password', { token: 'x'.repeat(43), password: 'NuevaClave#2026' })).statusCode).toBe(400);

      await post('/auth/forgot-password', { email: email('cond') });
      const token = tokenFromLog()!;
      await db.from('auth_password_resets').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).is('used_at', null);
      expect((await post('/auth/reset-password', { token, password: 'NuevaClave#2026' })).statusCode).toBe(400);
    });

    it('el enlace del correo apunta a una página servida por la API, con cabeceras seguras', async () => {
      await post('/auth/forgot-password', { email: email('cond') });
      const link = /(https?:\/\/\S+\?token=[\w-]+)/.exec(captured.join('\n'))![1]!;
      expect(link).toContain('/api/v1/auth/reset-password?token=');

      const page = await app.inject({ method: 'GET', url: new URL(link).pathname + new URL(link).search });
      expect(page.statusCode).toBe(200);
      expect(page.headers['content-type']).toMatch(/text\/html/);
      expect(page.headers['cache-control']).toBe('no-store');
      expect(page.headers['referrer-policy']).toBe('no-referrer');
      expect(String(page.headers['content-security-policy'])).toContain("default-src 'none'");
      expect(page.body).toContain('Nueva contraseña');
      // el token NO se incrusta en el HTML (se lee en el navegador)
      expect(page.body).not.toContain(new URL(link).searchParams.get('token')!);
    });

    it('no genera enlace para las cuentas sintéticas del bot de WhatsApp', async () => {
      await post('/auth/forgot-password', { email: 'wa-50700000000@bot.poolsar.app' });
      expect(tokenFromLog()).toBeUndefined();
    });
  });

  describe('administración de roles', () => {
    it('un administrador crea un moderador que puede iniciar sesión con la clave temporal', async () => {
      const admin = (await login('admin1@poolsar.dev')).json();
      const r = await post('/admin/roles-privilegiados', { email: email('mod'), role: 'moderador', fullName: 'Mod Test' }, admin.accessToken);
      expect(r.statusCode).toBe(201);
      expect(r.json().tempPassword).toEqual(expect.any(String));

      const l = await login(email('mod'), r.json().tempPassword);
      expect(l.statusCode).toBe(200);
      expect(l.json().user.userRole).toBe('moderador');
    });

    it('rechaza crear un rol con un email ya existente', async () => {
      const admin = (await login('admin1@poolsar.dev')).json();
      const r = await post('/admin/roles-privilegiados', { email: email('mod'), role: 'moderador', fullName: 'Mod Dup' }, admin.accessToken);
      expect(r.statusCode).toBeGreaterThanOrEqual(400);
    });
  });
});

suite('Rate limiting de /auth', () => {
  it('responde 429 al exceder los intentos de login por segundo', async () => {
    const app = await boot('on');
    try {
      const codes: number[] = [];
      for (let i = 0; i < 12; i++) {
        const r = await app.inject({
          method: 'POST', url: '/api/v1/auth/login',
          payload: { email: 'nadie@poolsar.test', password: 'whatever123' },
        });
        codes.push(r.statusCode);
      }
      expect(codes.filter((c) => c === 401).length).toBeGreaterThan(0);
      expect(codes).toContain(429);
    } finally {
      await app.close();
      await closeDbPools();
    }
  });
});

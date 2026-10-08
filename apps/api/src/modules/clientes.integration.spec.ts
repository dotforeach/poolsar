// Endpoints que reemplazan las lecturas/escrituras directas a la BD que hacían los
// clientes con supabase-js: listado de SOS, notificaciones in-app y ubicación del ride.
// Requiere TEST_DATABASE_URL y seeds (pnpm db:migrate && pnpm db:seed):
//   TEST_DATABASE_URL=postgresql://poolsar:<pw>@localhost:5436/poolsar pnpm --filter @poolsar/api test -- clientes.integration
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { ValidationPipe } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { ThrottlerGuard } from '@nestjs/throttler';
import { SupabaseRestClient, closeDbPools } from '../common/supabase-rest.client';
import { GlobalExceptionFilter } from '../common/filters/global-exception.filter';
import { AuthModule } from './auth/auth.module';
import { SosController, SosService } from './sos/sos.module';
import { LocationService } from './sos/sos-location.service';
import { NotificacionesController, NotificacionesInboxService, NotificationsService } from './notifications/notifications.module';
import { RidesController, RidesService } from './rides/rides.module';

const url = process.env['TEST_DATABASE_URL'];
const suite = url ? describe : describe.skip;

const PASSWORD = 'Poolsar@2025!';
const RIDE_ID = 'd1111111-1111-1111-1111-111111111111';
const CONDUCTOR_ID = 'c1111111-1111-1111-1111-111111111111';
const run = Date.now();

suite('Endpoints para clientes (HTTP + Postgres)', () => {
  let app: NestFastifyApplication;
  let db: SupabaseRestClient;
  const sosIds: string[] = [];
  const notifIds: string[] = [];

  const req = (method: 'GET' | 'POST' | 'PATCH', path: string, token?: string, payload?: object) =>
    app.inject({ method, url: `/api/v1${path}`, payload, headers: token ? { authorization: `Bearer ${token}` } : {} });
  const login = async (email: string): Promise<string> =>
    (await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email, password: PASSWORD } })).json().accessToken;

  beforeAll(async () => {
    process.env['DATABASE_URL'] = url;
    process.env['JWT_SECRET'] = 'test-secret-de-al-menos-32-caracteres-xxxxx';
    const mod = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        JwtModule.registerAsync({ useFactory: () => ({ secret: process.env['JWT_SECRET'] }) }),
        AuthModule,
      ],
      controllers: [SosController, NotificacionesController, RidesController],
      providers: [
        SosService, LocationService, NotificacionesInboxService, RidesService,
        { provide: getQueueToken('sos-notifications'), useValue: { add: jest.fn().mockResolvedValue({}) } },
        { provide: NotificationsService, useValue: { enviarPush: jest.fn(), enviarEmail: jest.fn() } },
      ],
    }).overrideGuard(ThrottlerGuard).useValue({ canActivate: () => true }).compile();
    app = mod.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    db = new SupabaseRestClient({ getOrThrow: () => url } as any);
  });

  afterAll(async () => {
    if (sosIds.length) await db.from('sos_alertas').delete().in('id', sosIds);
    if (notifIds.length) await db.from('notificaciones').delete().in('id', notifIds);
    await db.from('ubicaciones_tiempo_real').delete().eq('ride_id', RIDE_ID);
    await db.from('rides').update({ estado: 'publicado' }).eq('id', RIDE_ID);
    const { data: ids } = await db.from('users').select('id').like('email', 'cl-*@poolsar.test');
    if (ids?.length) await db.from('audit_log').delete().in('usuario_id', ids.map((u: any) => u.id));
    await db.from('users').delete().like('email', 'cl-*@poolsar.test');
    await db.from('auth_credentials').delete().like('email', 'cl-*@poolsar.test');
    await app.close();
    await closeDbPools();
  });

  describe('GET /sos (dashboard e historial de policía)', () => {
    let agente: string;
    beforeAll(async () => {
      agente = await login('agente1@poolsar.dev');
      const mk = async (estado: string, minutos: number) => {
        const r = await db.from('sos_alertas').insert({
          activado_por: '22222222-2222-2222-2222-222222222222', activado_por_rol: 'pasajero',
          lat: 8.98, lng: -79.52, afectado_nombre: `T-${estado}`, estado,
          activado_en: new Date(Date.now() - minutos * 60000).toISOString(),
        }).select().single();
        if (r.error) throw new Error(r.error.message);
        sosIds.push(r.data.id);
      };
      await mk('activo', 1); await mk('activo', 2); await mk('atendido', 3); await mk('falsa_alarma', 4); await mk('cerrado', 5);
    });

    it('solo policía y administrador pueden listar', async () => {
      expect((await req('GET', '/sos')).statusCode).toBe(401);
      expect((await req('GET', '/sos', await login('pasajero1@poolsar.dev'))).statusCode).toBe(403);
      expect((await req('GET', '/sos', await login('moderador1@poolsar.dev'))).statusCode).toBe(403);
      expect((await req('GET', '/sos', await login('admin1@poolsar.dev'))).statusCode).toBe(200);
    });

    it('filtra por estados y ordena del más reciente al más antiguo', async () => {
      const r = await req('GET', '/sos?estados=activo,atendido&limit=50', agente);
      expect(r.statusCode).toBe(200);
      const { data, total } = r.json();
      const nuestros = data.filter((a: any) => sosIds.includes(a.id));
      expect(nuestros.map((a: any) => a.estado).sort()).toEqual(['activo', 'activo', 'atendido']);
      expect(total).toBeGreaterThanOrEqual(3);
      const fechas = data.map((a: any) => new Date(a.activado_en).getTime());
      expect(fechas).toEqual([...fechas].sort((x, y) => y - x));
    });

    it('historial: excluye activos, filtra y pagina con total', async () => {
      const todos = (await req('GET', '/sos?excluirEstado=activo&limit=2&offset=0', agente)).json();
      expect(todos.data.length).toBeLessThanOrEqual(2);
      expect(todos.data.every((a: any) => a.estado !== 'activo')).toBe(true);
      expect(todos.total).toBeGreaterThanOrEqual(3);

      const pag2 = (await req('GET', '/sos?excluirEstado=activo&limit=2&offset=2', agente)).json();
      const ids1 = todos.data.map((a: any) => a.id);
      expect(pag2.data.some((a: any) => ids1.includes(a.id))).toBe(false);

      const falsas = (await req('GET', '/sos?excluirEstado=activo&estados=falsa_alarma', agente)).json();
      expect(falsas.data.every((a: any) => a.estado === 'falsa_alarma')).toBe(true);
    });

    it('valida parámetros', async () => {
      expect((await req('GET', '/sos?estados=inventado', agente)).statusCode).toBe(400);
      expect((await req('GET', '/sos?limit=5000', agente)).statusCode).toBe(400);
      expect((await req('GET', '/sos?limit=abc', agente)).statusCode).toBe(400);
      expect((await req('GET', '/sos?excluirEstado=x', agente)).statusCode).toBe(400);
      expect((await req('GET', '/sos?hack=1', agente)).statusCode).toBe(400);
    });

    it('la policía puede atender un SOS (PATCH existente) y deja de estar activo', async () => {
      const activo = (await req('GET', '/sos?estados=activo', agente)).json().data.find((a: any) => sosIds.includes(a.id));
      const r = await req('PATCH', `/sos/${activo.id}`, agente, { estado: 'atendido', notasAtencion: 'Unidad en camino' });
      expect(r.statusCode).toBe(200);
      expect(r.json()).toEqual(expect.objectContaining({ estado: 'atendido', notas_atencion: 'Unidad en camino' }));
    });
  });

  describe('notificaciones', () => {
    const mkNotif = async (userId: string, titulo: string, leida = false) => {
      const r = await db.from('notificaciones').insert({ user_id: userId, tipo: 'ride_aceptado', titulo, cuerpo: 'c', leida }).select().single();
      notifIds.push(r.data.id);
      return r.data.id as string;
    };
    const PAS = '22222222-2222-2222-2222-222222222222';
    const COND = '11111111-1111-1111-1111-111111111111';

    it('lista solo las propias, más recientes primero, con límite', async () => {
      const mia1 = await mkNotif(PAS, `n1-${run}`);
      await new Promise((r) => setTimeout(r, 20));
      const mia2 = await mkNotif(PAS, `n2-${run}`);
      const ajena = await mkNotif(COND, `ajena-${run}`);

      const tok = await login('pasajero1@poolsar.dev');
      const r = await req('GET', '/notificaciones?limit=50', tok);
      expect(r.statusCode).toBe(200);
      const ids = r.json().map((n: any) => n.id);
      expect(ids).toEqual(expect.arrayContaining([mia1, mia2]));
      expect(ids).not.toContain(ajena);
      expect(ids.indexOf(mia2)).toBeLessThan(ids.indexOf(mia1));
      expect(Object.keys(r.json()[0]).sort()).toEqual(['created_at', 'cuerpo', 'datos', 'id', 'leida', 'tipo', 'titulo']);

      expect((await req('GET', '/notificaciones?limit=1', tok)).json()).toHaveLength(1);
      expect((await req('GET', '/notificaciones?limit=0', tok)).statusCode).toBe(400);
      expect((await req('GET', '/notificaciones')).statusCode).toBe(401);
    });

    it('marca como leída solo las propias', async () => {
      const mia = await mkNotif(PAS, `leer-${run}`);
      const ajena = await mkNotif(COND, `leer-ajena-${run}`);
      const tok = await login('pasajero1@poolsar.dev');

      expect((await req('PATCH', `/notificaciones/${mia}/leida`, tok)).json()).toEqual({ id: mia, leida: true });
      const { data } = await db.from('notificaciones').select('leida, leida_en').eq('id', mia).single();
      expect(data.leida).toBe(true);
      expect(data.leida_en).toBeTruthy();

      expect((await req('PATCH', `/notificaciones/${ajena}/leida`, tok)).statusCode).toBe(404);
      expect((await db.from('notificaciones').select('leida').eq('id', ajena).single()).data.leida).toBe(false);
    });

    it('leer-todas afecta solo a las no leídas del usuario', async () => {
      const a = await mkNotif(PAS, `todas-a-${run}`);
      const b = await mkNotif(PAS, `todas-b-${run}`);
      const ajena = await mkNotif(COND, `todas-ajena-${run}`);
      const tok = await login('pasajero1@poolsar.dev');

      const r = await req('POST', '/notificaciones/leer-todas', tok);
      expect(r.statusCode).toBe(200);
      expect(r.json().actualizadas).toBeGreaterThanOrEqual(2);
      const { data } = await db.from('notificaciones').select('id, leida').in('id', [a, b, ajena]);
      expect(Object.fromEntries(data.map((n: any) => [n.id, n.leida]))).toEqual({ [a]: true, [b]: true, [ajena]: false });
      expect((await req('POST', '/notificaciones/leer-todas', tok)).json().actualizadas).toBe(0);
    });
  });

  describe('POST /rides/:id/ubicacion (conductor)', () => {
    let conductor: string;
    const ubi = { lat: 8.9923, lng: -79.5101, velocidadKmh: 42.5 };

    beforeAll(async () => {
      conductor = await login('conductor1@poolsar.dev');
      await db.from('rides').update({ estado: 'en_curso' }).eq('id', RIDE_ID);
    });

    it('guarda la posición con el conductor tomado del JWT', async () => {
      const r = await req('POST', `/rides/${RIDE_ID}/ubicacion`, conductor, ubi);
      expect(r.statusCode).toBe(204);
      const { data } = await db.from('ubicaciones_tiempo_real').select('*').eq('ride_id', RIDE_ID).order('registrado_en', { ascending: false }).limit(1).single();
      expect(data).toEqual(expect.objectContaining({ conductor_id: CONDUCTOR_ID, lat: 8.9923, lng: -79.5101, velocidad_kmh: 42.5 }));
    });

    it('ignora un conductor_id enviado por el cliente (campo no permitido)', async () => {
      const r = await req('POST', `/rides/${RIDE_ID}/ubicacion`, conductor, { ...ubi, conductor_id: 'c9999999-9999-9999-9999-999999999999' });
      expect(r.statusCode).toBe(400);
    });

    it('rechaza a un pasajero, a un conductor ajeno y sin token', async () => {
      expect((await req('POST', `/rides/${RIDE_ID}/ubicacion`, undefined, ubi)).statusCode).toBe(401);
      expect((await req('POST', `/rides/${RIDE_ID}/ubicacion`, await login('pasajero1@poolsar.dev'), ubi)).statusCode).toBe(403);

      const email = `cl-otro-${run}@poolsar.test`;
      await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: { email, password: PASSWORD, fullName: 'Otro Cond', role: 'conductor' } });
      expect((await req('POST', `/rides/${RIDE_ID}/ubicacion`, await login(email), ubi)).statusCode).toBe(404);
    });

    it('valida coordenadas y rechaza rides que no están activos', async () => {
      expect((await req('POST', `/rides/${RIDE_ID}/ubicacion`, conductor, { lat: 95, lng: 0 })).statusCode).toBe(400);
      expect((await req('POST', `/rides/${RIDE_ID}/ubicacion`, conductor, { lat: 8.9 })).statusCode).toBe(400);

      await db.from('rides').update({ estado: 'publicado' }).eq('id', RIDE_ID);
      expect((await req('POST', `/rides/${RIDE_ID}/ubicacion`, conductor, ubi)).statusCode).toBe(400);
      await db.from('rides').update({ estado: 'en_curso' }).eq('id', RIDE_ID);
    });
  });
});

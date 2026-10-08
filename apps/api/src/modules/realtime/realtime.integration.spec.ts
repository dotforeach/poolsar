// Integración del tiempo real: NOTIFY de Postgres → listener → Socket.IO, con
// clientes reales, JWT reales y autorización por sala.
// Requiere TEST_DATABASE_URL y los seeds (pnpm db:migrate && pnpm db:seed):
//   TEST_DATABASE_URL=postgresql://poolsar:<pw>@localhost:5436/poolsar pnpm --filter @poolsar/api test -- realtime.integration
import { AddressInfo } from 'net';
import { ConfigModule } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { io, Socket } from 'socket.io-client';
import { Client } from 'pg';
import { closeDbPools, SupabaseRestClient } from '../../common/supabase-rest.client';
import { RealtimeAdapter, RealtimeModule } from './realtime.module';
import { REALTIME_PATH } from './realtime.gateway';

const url = process.env['TEST_DATABASE_URL'];
const suite = url ? describe : describe.skip;

const JWT_SECRET = 'test-secret-de-al-menos-32-caracteres-xxxxx';
const jwt = new JwtService({ secret: JWT_SECRET });

// IDs sembrados (database/migrations/012_seed_desarrollo.sql)
const U = {
  conductor: { auth: 'aaaaaaaa-0001-0001-0001-000000000001', pub: '11111111-1111-1111-1111-111111111111', role: 'conductor' },
  pasajero:  { auth: 'bbbbbbbb-0002-0002-0002-000000000002', pub: '22222222-2222-2222-2222-222222222222', role: 'pasajero' },
  moderador: { auth: 'cccccccc-0003-0003-0003-000000000003', pub: '33333333-3333-3333-3333-333333333333', role: 'moderador' },
  agente:    { auth: 'dddddddd-0004-0004-0004-000000000004', pub: '44444444-4444-4444-4444-444444444444', role: 'agente_policia' },
  admin:     { auth: 'eeeeeeee-0005-0005-0005-000000000005', pub: '55555555-5555-5555-5555-555555555555', role: 'administrador' },
};
const RIDE_ID = 'd1111111-1111-1111-1111-111111111111';
const CONDUCTOR_ID = 'c1111111-1111-1111-1111-111111111111';
const PASAJERO_ID = '22222222-2222-2222-2222-222222222222';

const tokenFor = (u: { auth: string; role: string }, expiresIn: number | string = 300) =>
  jwt.sign({ sub: u.auth, aud: 'authenticated', app_metadata: { user_role: u.role } }, { expiresIn: expiresIn as any });

suite('Tiempo real (NOTIFY → Socket.IO)', () => {
  let app: NestFastifyApplication;
  let baseUrl: string;
  let db: SupabaseRestClient;
  const sockets: Socket[] = [];
  const cleanup = { sos: [] as string[], notif: [] as string[], solicitud: '' };

  const connect = (token?: string): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const s = io(baseUrl, { path: REALTIME_PATH, auth: token ? { token } : {}, transports: ['websocket'], reconnection: false });
      sockets.push(s);
      s.on('connect', () => resolve(s));
      s.on('connect_error', (e) => reject(e));
    });
  const as = (u: { auth: string; role: string }) => connect(tokenFor(u));
  const next = <T = any>(s: Socket, ev: string, ms = 2500): Promise<T> =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`timeout esperando "${ev}"`)), ms);
      s.once(ev, (p) => { clearTimeout(t); resolve(p); });
    });
  /** Verifica que NO llegue el evento en una ventana corta. */
  const never = (s: Socket, ev: string, ms = 600): Promise<boolean> =>
    new Promise((resolve) => {
      let got = false;
      const h = () => { got = true; };
      s.on(ev, h);
      setTimeout(() => { s.off(ev, h); resolve(!got); }, ms);
    });
  const emitAck = (s: Socket, ev: string, body: object): Promise<any> => s.timeout(3000).emitWithAck(ev, body);
  const insertSos = async (extra: Record<string, unknown> = {}) => {
    const r = await db.from('sos_alertas').insert({
      activado_por: U.pasajero.pub, activado_por_rol: 'pasajero', lat: 8.98, lng: -79.52,
      afectado_nombre: 'Ana Test', ...extra,
    }).select().single();
    if (r.error) throw new Error(r.error.message);
    cleanup.sos.push(r.data.id);
    return r.data;
  };

  beforeAll(async () => {
    process.env['DATABASE_URL'] = url;
    process.env['JWT_SECRET'] = JWT_SECRET;
    const mod = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), RealtimeModule],
    }).compile();
    app = mod.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.useWebSocketAdapter(new RealtimeAdapter(app, ['http://localhost:3000']));
    await app.init();
    await app.listen(0, '127.0.0.1');
    baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    db = new SupabaseRestClient({ getOrThrow: () => url } as any);

    // pasajero1 viaja en el ride sembrado (para probar el seguimiento autorizado)
    const sol = await db.from('ride_solicitudes').insert({ ride_id: RIDE_ID, pasajero_id: PASAJERO_ID, estado: 'aceptada' }).select().single();
    if (sol.error) throw new Error(sol.error.message);
    cleanup.solicitud = sol.data.id;
    const rp = await db.from('ride_pasajeros').insert({ ride_id: RIDE_ID, pasajero_id: PASAJERO_ID, solicitud_id: sol.data.id });
    if (rp.error) throw new Error(rp.error.message);
  });

  afterAll(async () => {
    sockets.forEach((s) => s.close());
    if (db) {
      await db.from('ubicaciones_tiempo_real').delete().eq('ride_id', RIDE_ID);
      if (cleanup.sos.length) await db.from('sos_alertas').delete().in('id', cleanup.sos);
      if (cleanup.notif.length) await db.from('notificaciones').delete().in('id', cleanup.notif);
      await db.from('ride_pasajeros').delete().eq('ride_id', RIDE_ID).eq('pasajero_id', PASAJERO_ID);
      if (cleanup.solicitud) await db.from('ride_solicitudes').delete().eq('id', cleanup.solicitud);
    }
    await app?.close();
    await closeDbPools();
  });

  describe('autenticación del handshake', () => {
    it('rechaza conexiones sin token', async () => {
      await expect(connect()).rejects.toThrow('unauthorized');
    });
    it('rechaza tokens inválidos, de otro secreto y alg=none', async () => {
      await expect(connect('basura')).rejects.toThrow('unauthorized');
      const ajeno = new JwtService({ secret: 'otro-secreto-distinto-de-32-caracteres!!' }).sign({ sub: U.admin.auth, app_metadata: { user_role: 'administrador' } });
      await expect(connect(ajeno)).rejects.toThrow('unauthorized');
      const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
      await expect(connect(`${b64({ alg: 'none' })}.${b64({ sub: U.admin.auth })}.`)).rejects.toThrow('unauthorized');
    });
    it('rechaza un token expirado con un motivo distinguible', async () => {
      await expect(connect(tokenFor(U.admin, -10))).rejects.toThrow('token_expired');
    });
    it('corta la conexión cuando expira el token', async () => {
      const s = await connect(tokenFor(U.agente, 1));
      await next(s, 'token:expired', 3000);
      await new Promise((r) => setTimeout(r, 200));
      expect(s.connected).toBe(false);
    });
  });

  describe('SOS', () => {
    it('llega a agente y administrador y al dueño, no a moderador ni a otros usuarios', async () => {
      const [agente, admin, dueno, moderador, conductor] = await Promise.all([
        as(U.agente), as(U.admin), as(U.pasajero), as(U.moderador), as(U.conductor),
      ]);
      const esperados = [next(agente, 'sos'), next(admin, 'sos'), next(dueno, 'sos')];
      const ningunos = [never(moderador, 'sos'), never(conductor, 'sos')];

      const sos = await insertSos();
      const [a, b, c] = await Promise.all(esperados);

      for (const p of [a, b, c]) {
        expect(p.op).toBe('INSERT');
        expect(p.new).toEqual(expect.objectContaining({ id: sos.id, estado: 'activo', afectado_nombre: 'Ana Test' }));
        expect(p.new.geom).toBeUndefined();
      }
      expect(await Promise.all(ningunos)).toEqual([true, true]);
    });

    it('las actualizaciones llegan como UPDATE', async () => {
      const agente = await as(U.agente);
      const insertado = next(agente, 'sos'); // INSERT: el listener se registra antes de insertar
      const sos = await insertSos();
      await insertado;
      const upd = next(agente, 'sos');
      const r = await db.from('sos_alertas').update({ estado: 'atendido' }).eq('id', sos.id);
      expect(r.error).toBeNull();
      const p = await upd;
      expect(p.op).toBe('UPDATE');
      expect(p.new.estado).toBe('atendido');
    });

    it('si la fila excede el límite de NOTIFY llega truncada con el id', async () => {
      const agente = await as(U.agente);
      const ev = next(agente, 'sos');
      const sos = await insertSos({ notas_atencion: 'x'.repeat(9000) });
      const p = await ev;
      expect(p.truncated).toBe(true);
      expect(p.new.id).toBe(sos.id);
      expect(p.new.notas_atencion).toBeUndefined();
    });
  });

  describe('notificaciones', () => {
    it('solo las recibe su dueño', async () => {
      const [dueno, otro, agente] = await Promise.all([as(U.pasajero), as(U.conductor), as(U.agente)]);
      const ev = next(dueno, 'notificacion');
      const ninguno = Promise.all([never(otro, 'notificacion'), never(agente, 'notificacion')]);

      const r = await db.from('notificaciones').insert({
        user_id: U.pasajero.pub, tipo: 'ride_aceptado', titulo: 'Hola', cuerpo: 'Tu ride fue aceptado', datos: { rideId: RIDE_ID },
      }).select().single();
      cleanup.notif.push(r.data.id);

      const p = await ev;
      expect(p.new).toEqual(expect.objectContaining({ id: r.data.id, titulo: 'Hola', datos: { rideId: RIDE_ID } }));
      expect(await ninguno).toEqual([true, true]);
    });
  });

  describe('ubicaciones de un ride', () => {
    const insertUbi = (lat = 8.99) =>
      db.from('ubicaciones_tiempo_real').insert({ ride_id: RIDE_ID, conductor_id: CONDUCTOR_ID, lat, lng: -79.5 });

    it('ride:join valida el UUID y el permiso', async () => {
      const ajeno = await as(U.moderador);
      expect(await emitAck(ajeno, 'ride:join', { rideId: 'no-uuid' })).toEqual({ ok: false, error: 'rideId inválido' });
      expect(await emitAck(ajeno, 'ride:join', { rideId: RIDE_ID })).toEqual({ ok: false, error: 'forbidden' });
      expect(await emitAck(ajeno, 'ride:join', { rideId: 'd9999999-9999-9999-9999-999999999999' })).toEqual({ ok: false, error: 'forbidden' });
    });

    it('conductor, pasajero del ride y agente reciben; un extraño no', async () => {
      const [conductor, pasajero, agente, extrano] = await Promise.all([as(U.conductor), as(U.pasajero), as(U.agente), as(U.moderador)]);
      for (const s of [conductor, pasajero, agente]) expect((await emitAck(s, 'ride:join', { rideId: RIDE_ID })).ok).toBe(true);
      expect((await emitAck(extrano, 'ride:join', { rideId: RIDE_ID })).ok).toBe(false);

      const esperados = [conductor, pasajero, agente].map((s) => next(s, 'ubicacion'));
      const ninguno = never(extrano, 'ubicacion');
      await insertUbi(8.9912);

      for (const p of await Promise.all(esperados)) {
        expect(p.op).toBe('INSERT');
        expect(p.new).toEqual(expect.objectContaining({ ride_id: RIDE_ID, lat: 8.9912 }));
      }
      expect(await ninguno).toBe(true);
    });

    it('sin ride:join no llegan ubicaciones, y ride:leave deja de enviarlas', async () => {
      const pasajero = await as(U.pasajero);
      expect(await never(pasajero, 'ubicacion', 500).then(async (ok) => { await insertUbi(); return ok; })).toBe(true);

      await emitAck(pasajero, 'ride:join', { rideId: RIDE_ID });
      const ev = next(pasajero, 'ubicacion');
      await insertUbi();
      await ev;

      await emitAck(pasajero, 'ride:leave', { rideId: RIDE_ID });
      const silencio = never(pasajero, 'ubicacion', 500);
      await insertUbi();
      expect(await silencio).toBe(true);
    });
  });

  describe('resiliencia', () => {
    it('si cae la conexión LISTEN se reconecta, avisa resync y los eventos siguen llegando', async () => {
      const agente = await as(U.agente);
      const resync = next(agente, 'resync', 8000);

      // Mata el backend que está escuchando (como un reinicio de Postgres o un corte de red)
      const admin = new Client({ connectionString: url });
      await admin.connect();
      const killed = await admin.query(
        `SELECT pg_terminate_backend(pid) AS ok FROM pg_stat_activity
          WHERE query LIKE 'LISTEN poolsar_realtime%' AND pid <> pg_backend_pid()`);
      await admin.end();
      expect(killed.rowCount).toBeGreaterThan(0);

      await resync;
      const ev = next(agente, 'sos');
      await insertSos();
      expect((await ev).op).toBe('INSERT');
    }, 15000);
  });
});

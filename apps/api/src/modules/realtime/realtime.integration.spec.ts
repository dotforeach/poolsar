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
import { connectRealtime, joinRide } from '@poolsar/realtime';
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
  // Otras suites usan la misma BD y generan eventos reales mientras esta corre:
  // se espera/descarta SOLO el evento que cumple el predicado (marca única de cada prueba).
  type Pred = (p: any) => boolean;
  const next = <T = any>(s: Socket, ev: string, pred: Pred = () => true, ms = 2500): Promise<T> =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => { s.off(ev, h); reject(new Error(`timeout esperando "${ev}"`)); }, ms);
      const h = (p: any) => { if (pred(p)) { clearTimeout(t); s.off(ev, h); resolve(p); } };
      s.on(ev, h);
    });
  /** Verifica que NO llegue un evento que cumpla el predicado en una ventana corta. */
  const never = (s: Socket, ev: string, pred: Pred = () => true, ms = 600): Promise<boolean> =>
    new Promise((resolve) => {
      let got = false;
      const h = (p: any) => { if (pred(p)) got = true; };
      s.on(ev, h);
      setTimeout(() => { s.off(ev, h); resolve(!got); }, ms);
    });
  const marca = (pre: string) => `${pre}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  /** lat con 7 decimales y valor único, para reconocer una ubicación entre las de otras suites */
  const latUnica = () => Number(`8.${String(Math.floor(1000000 + Math.random() * 8999999))}`);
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
      await next(s, 'token:expired', () => true, 3000);
      await new Promise((r) => setTimeout(r, 200));
      expect(s.connected).toBe(false);
    });
  });

  describe('SOS', () => {
    it('llega a agente y administrador y al dueño, no a moderador ni a otros usuarios', async () => {
      const [agente, admin, dueno, moderador, conductor] = await Promise.all([
        as(U.agente), as(U.admin), as(U.pasajero), as(U.moderador), as(U.conductor),
      ]);
      const m = marca('Ana');
      const mia: Pred = (p) => p.new.afectado_nombre === m;
      const esperados = [next(agente, 'sos', mia), next(admin, 'sos', mia), next(dueno, 'sos', mia)];
      const ningunos = [never(moderador, 'sos', mia), never(conductor, 'sos', mia)];

      const sos = await insertSos({ afectado_nombre: m });
      const [a, b, c] = await Promise.all(esperados);

      for (const p of [a, b, c]) {
        expect(p.op).toBe('INSERT');
        expect(p.new).toEqual(expect.objectContaining({ id: sos.id, estado: 'activo', afectado_nombre: m }));
        expect(p.new.geom).toBeUndefined();
      }
      expect(await Promise.all(ningunos)).toEqual([true, true]);
    });

    it('las actualizaciones llegan como UPDATE', async () => {
      const agente = await as(U.agente);
      const m = marca('Upd');
      const insertado = next(agente, 'sos', (p) => p.new.afectado_nombre === m); // el listener va antes del insert
      const sos = await insertSos({ afectado_nombre: m });
      await insertado;
      const upd = next(agente, 'sos', (p) => p.op === 'UPDATE' && p.new.id === sos.id);
      const r = await db.from('sos_alertas').update({ estado: 'atendido' }).eq('id', sos.id);
      expect(r.error).toBeNull();
      const p = await upd;
      expect(p.op).toBe('UPDATE');
      expect(p.new.estado).toBe('atendido');
    });

    it('si la fila excede el límite de NOTIFY llega truncada con el id', async () => {
      const agente = await as(U.agente);
      const ev = next(agente, 'sos', (p) => p.truncated === true);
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
      const m = marca('Hola');
      const mia: Pred = (p) => p.new.titulo === m;
      const ev = next(dueno, 'notificacion', mia);
      const ninguno = Promise.all([never(otro, 'notificacion', mia), never(agente, 'notificacion', mia)]);

      const r = await db.from('notificaciones').insert({
        user_id: U.pasajero.pub, tipo: 'ride_aceptado', titulo: m, cuerpo: 'Tu ride fue aceptado', datos: { rideId: RIDE_ID },
      }).select().single();
      cleanup.notif.push(r.data.id);

      const p = await ev;
      expect(p.new).toEqual(expect.objectContaining({ id: r.data.id, titulo: m, datos: { rideId: RIDE_ID } }));
      expect(await ninguno).toEqual([true, true]);
    });
  });

  describe('ubicaciones de un ride', () => {
    const insertUbi = (lat = latUnica()) =>
      db.from('ubicaciones_tiempo_real').insert({ ride_id: RIDE_ID, conductor_id: CONDUCTOR_ID, lat, lng: -79.5 });
    const esLat = (lat: number): Pred => (p) => Number(p.new.lat) === lat;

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

      const lat = latUnica();
      const esperados = [conductor, pasajero, agente].map((s) => next(s, 'ubicacion', esLat(lat)));
      const ninguno = never(extrano, 'ubicacion', esLat(lat));
      await insertUbi(lat);

      for (const p of await Promise.all(esperados)) {
        expect(p.op).toBe('INSERT');
        expect(p.new).toEqual(expect.objectContaining({ ride_id: RIDE_ID, lat }));
      }
      expect(await ninguno).toBe(true);
    });

    it('sin ride:join no llegan ubicaciones, y ride:leave deja de enviarlas', async () => {
      const pasajero = await as(U.pasajero);
      const antes = latUnica();
      const sinUnirse = never(pasajero, 'ubicacion', esLat(antes), 500);
      await insertUbi(antes);
      expect(await sinUnirse).toBe(true);

      await emitAck(pasajero, 'ride:join', { rideId: RIDE_ID });
      const durante = latUnica();
      const ev = next(pasajero, 'ubicacion', esLat(durante));
      await insertUbi(durante);
      await ev;

      await emitAck(pasajero, 'ride:leave', { rideId: RIDE_ID });
      const despues = latUnica();
      const silencio = never(pasajero, 'ubicacion', esLat(despues), 500);
      await insertUbi(despues);
      expect(await silencio).toBe(true);
    });
  });


  describe('cliente @poolsar/realtime (renovación de token y reconexión)', () => {
    const opened: Socket[] = [];
    afterEach(() => { opened.splice(0).forEach((s) => s.close()); });
    const client = (opts: Parameters<typeof connectRealtime>[0]) => { const s = connectRealtime(opts); opened.push(s); return s; };
    const connected = (s: Socket, ms = 6000) => new Promise<void>((res, rej) => {
      if (s.connected) return res();
      const t = setTimeout(() => rej(new Error('no conectó')), ms);
      s.once('connect', () => { clearTimeout(t); res(); });
    });

    it('conecta con el token del proveedor y recibe eventos; acepta URL con /api/v1', async () => {
      const s = client({ url: `${baseUrl}/api/v1`, getToken: () => tokenFor(U.agente) });
      await connected(s);
      const m = marca('Lib');
      const ev = next(s, 'sos', (p) => p.new.afectado_nombre === m);
      await insertSos({ afectado_nombre: m });
      expect((await ev).op).toBe('INSERT');
    });

    it('si el handshake se rechaza por token vencido: avisa, pide uno nuevo y reconecta solo', async () => {
      let llamadas = 0;
      const errores: string[] = [];
      const s = client({
        url: baseUrl,
        // 1.ª vez token vencido, luego uno vigente (como tras refrescar la sesión)
        getToken: () => (llamadas++ === 0 ? tokenFor(U.agente, -10) : tokenFor(U.agente)),
        onAuthError: (r) => { errores.push(r); },
      });
      await connected(s);
      expect(errores).toEqual(['token_expired']);
      expect(llamadas).toBeGreaterThanOrEqual(2);
    }, 10000);

    it('si el servidor corta la sesión por expiración: renueva el token y vuelve a conectar', async () => {
      let llamadas = 0;
      let avisos = 0;
      const s = client({
        url: baseUrl,
        getToken: () => (llamadas++ === 0 ? tokenFor(U.agente, 1) : tokenFor(U.agente, 300)),
        onAuthError: () => { avisos++; },
      });
      await connected(s);
      // espera al corte por expiración y a la reconexión con el token nuevo
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('no se reconectó')), 8000);
        let cortado = false;
        s.on('disconnect', () => { cortado = true; });
        s.on('connect', () => { if (cortado) { clearTimeout(t); resolve(); } });
      });
      expect(avisos).toBeGreaterThanOrEqual(1);
      expect(s.connected).toBe(true);
      // y sigue recibiendo eventos con la sesión nueva
      const m = marca('Sesion');
      const ev = next(s, 'sos', (p) => p.new.afectado_nombre === m);
      await insertSos({ afectado_nombre: m });
      expect((await ev).op).toBe('INSERT');
    }, 12000);

    it('joinRide resuelve true si está autorizado y false si no', async () => {
      const conductor = client({ url: baseUrl, getToken: () => tokenFor(U.conductor) });
      const extrano = client({ url: baseUrl, getToken: () => tokenFor(U.moderador) });
      await Promise.all([connected(conductor), connected(extrano)]);
      expect(await joinRide(conductor, RIDE_ID)).toBe(true);
      expect(await joinRide(extrano, RIDE_ID)).toBe(false);
    });
  });

  describe('resiliencia', () => {
    it('si cae la conexión LISTEN se reconecta, avisa resync y los eventos siguen llegando', async () => {
      const agente = await as(U.agente);
      const resync = next(agente, 'resync', () => true, 8000);

      // Mata el backend que está escuchando (como un reinicio de Postgres o un corte de red)
      const admin = new Client({ connectionString: url });
      await admin.connect();
      const killed = await admin.query(
        `SELECT pg_terminate_backend(pid) AS ok FROM pg_stat_activity
          WHERE query LIKE 'LISTEN poolsar_realtime%' AND pid <> pg_backend_pid()`);
      await admin.end();
      expect(killed.rowCount).toBeGreaterThan(0);

      await resync;
      const m = marca('Resil');
      const ev = next(agente, 'sos', (p) => p.new.afectado_nombre === m);
      await insertSos({ afectado_nombre: m });
      expect((await ev).op).toBe('INSERT');
    }, 15000);
  });
});

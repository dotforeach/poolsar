// Prueba de integración del cliente de datos contra PostgreSQL real.
// Se ejecuta solo si hay TEST_DATABASE_URL (docker compose up -d && pnpm db:migrate):
//   TEST_DATABASE_URL=postgresql://poolsar:poolsar_dev_pass@localhost:5436/poolsar pnpm --filter @poolsar/api test -- supabase-rest
import { readFileSync, readdirSync, statSync } from 'fs';
import { join } from 'path';
import { ConfigService } from '@nestjs/config';
import { SupabaseRestClient, closeDbPools } from './supabase-rest.client';

const url = process.env['TEST_DATABASE_URL'];
const suite = url ? describe : describe.skip;

suite('SupabaseRestClient sobre PostgreSQL', () => {
  let db: SupabaseRestClient;

  beforeAll(() => {
    db = new SupabaseRestClient(new ConfigService({ DATABASE_URL: url }));
  });
  afterAll(() => closeDbPools());

  it('select simple devuelve arreglo y respeta eq/order/limit', async () => {
    const { data, error } = await db.from('users').select('id, email, role').eq('role', 'conductor').order('email').limit(2);
    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeLessThanOrEqual(2);
    expect(Object.keys(data[0]).sort()).toEqual(['email', 'id', 'role']);
  });

  it('single() devuelve objeto o null, nunca error por 0 filas', async () => {
    const miss = await db.from('users').select('id').eq('email', 'no-existe@x.com').single();
    expect(miss).toEqual({ data: null, error: null, count: undefined });
    const hit = await db.from('users').select('id, email').limit(1).single();
    expect(hit.data).toEqual(expect.objectContaining({ id: expect.any(String) }));
  });

  it('count exact con head devuelve número real', async () => {
    const { count, data, error } = await db.from('users').select('id', { count: 'exact', head: true });
    expect(error).toBeNull();
    expect(data).toBeNull();
    expect(count).toBeGreaterThan(0);
  });

  it('count exact sin head ignora el límite de página', async () => {
    const { data, count } = await db.from('users').select('id', { count: 'exact' }).range(0, 1);
    expect(data.length).toBe(2);
    expect(count).toBeGreaterThan(2);
  });

  it('embed N-a-1 devuelve objeto', async () => {
    const { data, error } = await db.from('conductores').select('id, users(full_name, email)').limit(1).single();
    expect(error).toBeNull();
    expect(data.users).toEqual({ full_name: expect.any(String), email: expect.any(String) });
  });

  it('embed 1-a-N devuelve arreglo y anidado de varios niveles', async () => {
    const { data, error } = await db
      .from('empresas')
      .select('*, contratos_empresa(*), empleados_empresa(*, users(id, full_name, email))')
      .limit(1)
      .single();
    expect(error).toBeNull();
    expect(Array.isArray(data.contratos_empresa)).toBe(true);
    expect(Array.isArray(data.empleados_empresa)).toBe(true);
  });

  it('embed con espacio antes del paréntesis y varios hermanos', async () => {
    const { data, error } = await db
      .from('rutas_fijas')
      .select('*, paradas_ruta(*), conductores(id, users(full_name)), vehiculos(marca, modelo, placa)')
      .limit(1)
      .single();
    expect(error).toBeNull();
    expect(Array.isArray(data.paradas_ruta)).toBe(true);
  });

  it('numeric sale como número y timestamptz como ISO (igual que PostgREST)', async () => {
    const { data } = await db.from('suscripciones').select('*').limit(1).single();
    if (!data) return;
    for (const v of Object.values(data)) expect(typeof v === 'bigint').toBe(false);
    expect(data.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('or() con ilike y comodín *', async () => {
    const { data, error } = await db.from('users').select('id').or('full_name.ilike.*a*,email.ilike.*a*');
    expect(error).toBeNull();
    expect(data.length).toBeGreaterThan(0);
  });

  it('in(), is(), not() y filtros de rango', async () => {
    const r1 = await db.from('users').select('id').in('role', ['conductor', 'pasajero']);
    expect(r1.error).toBeNull();
    const r2 = await db.from('notificaciones').select('id').is('leida_en', null);
    expect(r2.error).toBeNull();
    const r3 = await db.from('users').select('id').not('role', 'eq', 'conductor');
    expect(r3.error).toBeNull();
    const r4 = await db.from('users').select('id').gte('created_at', '2000-01-01').lt('created_at', '2999-01-01');
    expect(r4.error).toBeNull();
  });

  it('error de FK/unicidad conserva el SQLSTATE en error.code', async () => {
    const { data: u } = await db.from('users').select('email').limit(1).single();
    const dup = await db.from('users').insert({ email: u.email, auth_id: '00000000-0000-0000-0000-000000000099', full_name: 'x', role: 'pasajero' });
    expect(dup.data).toBeNull();
    expect(dup.error?.code).toBe('23505');
  });

  it('insert / update / delete con RETURNING, DEFAULTs, enum y jsonb', async () => {
    const { data: u } = await db.from('users').select('id').limit(1).single();

    const ins = await db
      .from('notificaciones')
      .insert({ user_id: u.id, tipo: 'ride_solicitud', titulo: 'T', cuerpo: 'C', datos: { a: [1, 2], b: { c: true } } })
      .select()
      .single();
    expect(ins.error).toBeNull();
    expect(ins.data).toEqual(expect.objectContaining({ titulo: 'T', leida: false, datos: { a: [1, 2], b: { c: true } } }));
    expect(ins.data.id).toEqual(expect.any(String));   // DEFAULT uuid_generate_v4()
    expect(ins.data.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T/); // DEFAULT now()

    const up = await db.from('notificaciones').update({ leida: true, titulo: 'T2' }).eq('id', ins.data.id).select().single();
    expect(up.error).toBeNull();
    expect(up.data).toEqual(expect.objectContaining({ leida: true, titulo: 'T2', cuerpo: 'C' })); // no pisa lo demás

    const sinMatch = await db.from('notificaciones').update({ leida: true }).eq('id', '00000000-0000-0000-0000-000000000000');
    expect(sinMatch.data).toEqual([]);

    const del = await db.from('notificaciones').delete().eq('id', ins.data.id);
    expect(del.error).toBeNull();
    const gone = await db.from('notificaciones').select('id').eq('id', ins.data.id).single();
    expect(gone.data).toBeNull();
  });

  // Igual que PostgREST sin `missing=default`: en un insert múltiple las columnas
  // ausentes de ALGUNA fila se escriben como NULL en esa fila, así que las filas
  // deben traer las mismas claves.
  it('insert múltiple y upsert idempotente por clave única', async () => {
    const { data: u } = await db.from('users').select('id').limit(1).single();
    const many = await db.from('notificaciones').insert([
      { user_id: u.id, tipo: 'ride_solicitud', titulo: 'A', cuerpo: 'x', leida: false },
      { user_id: u.id, tipo: 'ride_aceptado', titulo: 'B', cuerpo: 'y', leida: true },
    ]);
    expect(many.error).toBeNull();
    expect(many.data).toHaveLength(2);
    await db.from('notificaciones').delete().in('id', many.data.map((r: any) => r.id));

    // upsert con PK: la segunda vez actualiza en lugar de duplicar
    const first = await db.from('notificaciones').upsert({ user_id: u.id, tipo: 'ride_solicitud', titulo: 'U1', cuerpo: 'x' }).select().single();
    const second = await db.from('notificaciones').upsert({ id: first.data.id, user_id: u.id, tipo: 'ride_solicitud', titulo: 'U2', cuerpo: 'x' }).select().single();
    expect(second.error).toBeNull();
    expect(second.data.id).toBe(first.data.id);
    expect(second.data.titulo).toBe('U2');
    await db.from('notificaciones').delete().eq('id', first.data.id);
  });

  it('rpc: función de tabla → arreglo; void → null; inexistente → error', async () => {
    const buscar = await db.rpc('buscar_rides_cercanos', {
      p_origen_lat: 8.98, p_origen_lng: -79.52, p_radio_metros: 50000, p_fecha: null, p_asientos: 1, p_solo_mujeres: false,
    });
    expect(buscar.error).toBeNull();
    expect(Array.isArray(buscar.data)).toBe(true);

    const nope = await db.rpc('fn_que_no_existe', {});
    expect(nope.error?.code).toBe('42883');
  });

  it('rechaza identificadores con inyección SQL', async () => {
    const r = await db.from('users; DROP TABLE users;--').select('id');
    expect(r.error).not.toBeNull();
    const c = await db.from('users').select('id').eq('role"; DROP TABLE users;--', 'x');
    expect(c.error).not.toBeNull();
  });

  it('valores con comillas y SQL en filtros van parametrizados', async () => {
    const r = await db.from('users').select('id').eq('email', "x' OR '1'='1");
    expect(r.error).toBeNull();
    expect(r.data).toEqual([]);
  });

  it('alias y pista de FK: dos relaciones a la misma tabla', async () => {
    const { data, error } = await db
      .from('incidentes')
      .select('id, reportador:users!reportado_por (full_name), acusado:users!reportado_contra (full_name, email)')
      .limit(1);
    expect(error).toBeNull();
    if (data.length) {
      expect(data[0]).toHaveProperty('reportador');
      expect(data[0]).toHaveProperty('acusado');
    }
  });

  // Recorre el código fuente: cada `.from('tabla').select('...')` literal debe
  // resolverse contra el esquema real (relaciones, columnas y sintaxis).
  it('todos los select() literales del código de la API se ejecutan sin error', async () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const full = join(dir, f);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.ts$/.test(f) && !/\.spec\.ts$/.test(f)) files.push(full);
      }
    };
    walk(join(__dirname, '..'));

    const re = /\.from\('([a-z_]+)'\)\s*\.select\(\s*(?:`([^`]*)`|'([^']*)')/g;
    const found: Array<{ table: string; sel: string; file: string }> = [];
    for (const file of files) {
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(re)) found.push({ table: m[1]!, sel: (m[2] ?? m[3])!, file: file.split('/src/')[1]! });
    }
    expect(found.length).toBeGreaterThan(40);

    const failures: string[] = [];
    for (const { table, sel, file } of found) {
      const r = await db.from(table).select(sel).limit(1);
      if (r.error) failures.push(`${file} → ${table}.select(${sel.replace(/\s+/g, ' ').trim()}): ${r.error.message}`);
    }
    expect(failures).toEqual([]);
  });
});

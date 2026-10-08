// Importación de usuarios de GoTrue: los hashes bcrypt originales deben seguir funcionando
// con el login nuevo, y los emails se normalizan.
import { readFileSync } from 'fs';
import { join } from 'path';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';
import { CredentialsService } from './credentials.service';
import { closeDbPools } from '../../common/supabase-rest.client';

const url = process.env['TEST_DATABASE_URL'];
const suite = url ? describe : describe.skip;
const run = Date.now();
const ids = {
  ok:      '5e000000-0000-4000-8000-0000000000a1',
  mayus:   '5e000000-0000-4000-8000-0000000000a2',
  sinPass: '5e000000-0000-4000-8000-0000000000a3',
  sinMail: '5e000000-0000-4000-8000-0000000000a4',
  baneado: '5e000000-0000-4000-8000-0000000000a5',
};

suite('importar_auth_users.sql', () => {
  const sql = readFileSync(join(__dirname, '../../../../../database/tools/importar_auth_users.sql'), 'utf8');
  let pg: Client;

  beforeAll(async () => {
    pg = new Client({ connectionString: url });
    await pg.connect();
    await pg.query('DROP TABLE IF EXISTS auth.users_origen');
    // Misma forma que auth.users de GoTrue (solo lo que se importa)
    await pg.query(`CREATE TABLE auth.users_origen (
      id uuid PRIMARY KEY, email text, phone text, encrypted_password text, email_confirmed_at timestamptz,
      raw_app_meta_data jsonb, raw_user_meta_data jsonb, banned_until timestamptz, created_at timestamptz, updated_at timestamptz)`);
    const hash = "crypt('Clave-Original-1', gen_salt('bf', 10))"; // $2a$10$ — el formato exacto de GoTrue
    await pg.query(`INSERT INTO auth.users_origen VALUES
      ('${ids.ok}',      'imp-ok-${run}@poolsar.test',    '+50760000001', ${hash}, now(), '{"user_role":"conductor"}', '{"full_name":"Imp Ok"}', NULL, now(), now()),
      ('${ids.mayus}',   '  IMP-Mayus-${run}@Poolsar.TEST ', '',          ${hash}, now(), '{"user_role":"pasajero"}',  '{}', NULL, now(), now()),
      ('${ids.sinPass}', 'imp-sinpass-${run}@poolsar.test', NULL,         NULL,   now(), '{}', '{}', NULL, now(), now()),
      ('${ids.sinMail}', NULL,                             '+50760000002', ${hash}, now(), '{}', '{}', NULL, now(), now()),
      ('${ids.baneado}', 'imp-ban-${run}@poolsar.test',    NULL,         ${hash}, now(), '{"user_role":"pasajero"}', '{}', now() + interval '1 day', now(), now())`);
  });

  afterAll(async () => {
    await pg.query('DELETE FROM public.auth_credentials WHERE auth_id = ANY($1)', [Object.values(ids)]);
    await pg.query('DROP TABLE IF EXISTS auth.users_origen');
    await pg.end();
    await closeDbPools();
  });

  it('importa solo las cuentas con email y contraseña, conservando UUID y metadatos', async () => {
    await pg.query(sql);
    const { rows } = await pg.query('SELECT * FROM public.auth_credentials WHERE auth_id = ANY($1) ORDER BY email', [Object.values(ids)]);
    expect(rows.map((r) => r.auth_id).sort()).toEqual([ids.ok, ids.mayus, ids.baneado].sort());

    const ok = rows.find((r) => r.auth_id === ids.ok);
    expect(ok.email).toBe(`imp-ok-${run}@poolsar.test`);
    expect(ok.app_metadata).toEqual({ user_role: 'conductor' });
    expect(ok.password_hash).toMatch(/^\$2a\$10\$/);

    const mayus = rows.find((r) => r.auth_id === ids.mayus);
    expect(mayus.email).toBe(`imp-mayus-${run}@poolsar.test`); // normalizado a minúsculas y sin espacios
    expect(mayus.phone).toBeNull();                               // '' → NULL
  });

  it('la contraseña ORIGINAL sigue funcionando con el login nuevo (sin restablecer)', async () => {
    const creds = new CredentialsService(new ConfigService({ DATABASE_URL: url }));
    const c = await creds.verify(`imp-ok-${run}@poolsar.test`, 'Clave-Original-1');
    expect(c?.auth_id).toBe(ids.ok);
    expect(await creds.verify(`imp-ok-${run}@poolsar.test`, 'otra')).toBeNull();
    expect((await creds.verify(`IMP-MAYUS-${run}@poolsar.test`, 'Clave-Original-1'))?.auth_id).toBe(ids.mayus);
  });

  it('respeta banned_until de GoTrue', async () => {
    const creds = new CredentialsService(new ConfigService({ DATABASE_URL: url }));
    expect(await creds.verify(`imp-ban-${run}@poolsar.test`, 'Clave-Original-1')).toBeNull();
  });

  it('es idempotente: correrlo dos veces no duplica ni falla', async () => {
    await pg.query(sql);
    const { rows } = await pg.query('SELECT count(*)::int AS n FROM public.auth_credentials WHERE auth_id = ANY($1)', [Object.values(ids)]);
    expect(rows[0].n).toBe(3);
  });
});

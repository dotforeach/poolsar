import { ConfigService } from '@nestjs/config';
import { SupabaseRestClient, closeDbPools } from '../common/supabase-rest.client';
import { CredentialsService } from '../modules/auth/credentials.service';
import { crearUsuarioPrivilegiado } from './create-admin';

const url = process.env['TEST_DATABASE_URL'];
const suite = url ? describe : describe.skip;
const run = Date.now();

suite('crearUsuarioPrivilegiado (Postgres real)', () => {
  const config = new ConfigService({ DATABASE_URL: url });
  let db: SupabaseRestClient;
  beforeAll(() => { db = new SupabaseRestClient(config); });
  afterAll(async () => {
    await db.from('users').delete().like('email', 'ca-*@poolsar.test');
    await db.from('auth_credentials').delete().like('email', 'ca-*@poolsar.test');
    await closeDbPools();
  });

  it('crea credenciales + users + fila de administradores y la contraseña funciona', async () => {
    const email = `ca-admin-${run}@poolsar.test`;
    const r = await crearUsuarioPrivilegiado(config, { email: email.toUpperCase(), fullName: 'Admin Test' });
    expect(r.role).toBe('administrador');
    expect(r.password.length).toBeGreaterThanOrEqual(15);

    const { data: u } = await db.from('users').select('id, role, email, account_status').eq('auth_id', r.authId).single();
    expect(u).toEqual(expect.objectContaining({ role: 'administrador', email, account_status: 'activo' }));
    expect((await db.from('administradores').select('id').eq('user_id', u.id).single()).data).toBeTruthy();

    const cred = await new CredentialsService(config).verify(email, r.password);
    expect(cred?.app_metadata).toEqual({ user_role: 'administrador' });
  });

  it('rechaza un email repetido, claves cortas y datos incompletos sin dejar basura', async () => {
    const email = `ca-dup-${run}@poolsar.test`;
    await crearUsuarioPrivilegiado(config, { email, fullName: 'Uno', role: 'moderador', password: 'una-clave-larga-123' });
    await expect(crearUsuarioPrivilegiado(config, { email, fullName: 'Dos' })).rejects.toThrow(/Ya existe/);
    await expect(crearUsuarioPrivilegiado(config, { email: `ca-x-${run}@poolsar.test`, fullName: 'X', password: 'corta' })).rejects.toThrow(/entre 12 y 72/);
    await expect(crearUsuarioPrivilegiado(config, { email: 'no-es-email', fullName: 'X' })).rejects.toThrow(/Email inválido/);
    await expect(crearUsuarioPrivilegiado(config, { email: `ca-y-${run}@poolsar.test`, fullName: '' })).rejects.toThrow(/nombre/);
    await expect(crearUsuarioPrivilegiado(config, { email: `ca-z-${run}@poolsar.test`, fullName: 'Z', role: 'agente_policia' })).rejects.toThrow(/placa/);
    await expect(crearUsuarioPrivilegiado(config, { email: `ca-w-${run}@poolsar.test`, fullName: 'W', role: 'conductor' as any })).rejects.toThrow(/Rol inválido/);
    const fallidos = ['x', 'y', 'z', 'w'].map((n) => `ca-${n}-${run}@poolsar.test`);
    expect((await db.from('auth_credentials').select('auth_id').in('email', fallidos)).data).toEqual([]);
    expect((await db.from('users').select('id').in('email', fallidos)).data).toEqual([]);
    expect((await db.from('auth_credentials').select('auth_id').eq('email', email)).data).toHaveLength(1);
  });

  it('crea un agente de policía con su placa', async () => {
    const email = `ca-agente-${run}@poolsar.test`;
    const r = await crearUsuarioPrivilegiado(config, { email, fullName: 'Agente', role: 'agente_policia', badge: `B-${run}`, unidad: 'Unidad 7' });
    const { data: u } = await db.from('users').select('id').eq('auth_id', r.authId).single();
    expect((await db.from('agentes_policia').select('badge_numero, unidad').eq('user_id', u.id).single()).data)
      .toEqual({ badge_numero: `B-${run}`, unidad: 'Unidad 7' });
  });
});

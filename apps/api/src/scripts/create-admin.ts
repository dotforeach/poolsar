// =============================================================================
// poolsar — Crear el primer usuario privilegiado (administrador, moderador, agente)
// =============================================================================
// En una BD nueva no hay ningún usuario que pueda crear administradores desde el panel;
// esto cubre el arranque (antes se hacía a mano en Supabase Studio).
//
//   docker compose -f docker-compose.prod.yml exec api \
//     node dist/scripts/create-admin.js --email admin@poolsar.app --name "Admin Poolsar"
//
//   --role administrador | moderador | agente_policia   (por defecto administrador)
//   --password <clave>                                  (si falta se genera y se muestra una vez)
//   --badge <placa> --unidad <unidad>                   (solo agente_policia)
// =============================================================================
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { SupabaseRestClient, closeDbPools } from '../common/supabase-rest.client';
import { CredentialsService, EmailTakenError, normalizeEmail } from '../modules/auth/credentials.service';

export type RolPrivilegiado = 'administrador' | 'moderador' | 'agente_policia';
const ROLES: RolPrivilegiado[] = ['administrador', 'moderador', 'agente_policia'];

export interface CrearPrivilegiadoInput {
  email: string;
  fullName: string;
  role?: RolPrivilegiado;
  password?: string;
  badge?: string;
  unidad?: string;
}

/** Crea credenciales + users + tabla del rol. Devuelve la contraseña usada. */
export async function crearUsuarioPrivilegiado(config: ConfigService, input: CrearPrivilegiadoInput) {
  const role = input.role ?? 'administrador';
  if (!ROLES.includes(role)) throw new Error(`Rol inválido: ${role}. Usa: ${ROLES.join(', ')}`);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email)) throw new Error('Email inválido.');
  if (!input.fullName?.trim()) throw new Error('Falta el nombre (--name).');
  if (input.password !== undefined && (input.password.length < 12 || input.password.length > 72)) {
    throw new Error('La contraseña debe tener entre 12 y 72 caracteres.');
  }
  if (role === 'agente_policia' && !input.badge) throw new Error('El agente necesita --badge (placa).');

  const db = new SupabaseRestClient(config);
  const credentials = new CredentialsService(config);
  const password = input.password ?? randomBytes(15).toString('base64url');

  let authId: string;
  try {
    authId = (await credentials.create({
      email: input.email, password, appMetadata: { user_role: role }, userMetadata: { full_name: input.fullName },
    })).auth_id;
  } catch (e) {
    if (e instanceof EmailTakenError) throw new Error(`Ya existe un usuario con el email ${input.email}.`);
    throw e;
  }

  try {
    const { data: user, error } = await db.from('users').insert({
      auth_id: authId, email: normalizeEmail(input.email), full_name: input.fullName.trim(),
      role, account_status: 'activo',
    }).select().single();
    if (error || !user) throw new Error(error?.message ?? 'No se pudo crear el usuario.');

    const tabla = role === 'administrador' ? 'administradores' : role === 'moderador' ? 'moderadores' : 'agentes_policia';
    const fila = role === 'agente_policia'
      ? { user_id: user.id, badge_numero: input.badge, unidad: input.unidad ?? '' }
      : { user_id: user.id };
    const { error: rolError } = await db.from(tabla).insert(fila);
    if (rolError) throw new Error(rolError.message);

    return { userId: user.id as string, authId, email: normalizeEmail(input.email), role, password };
  } catch (e) {
    await credentials.remove(authId); // sin cuentas a medias
    await db.from('users').delete().eq('auth_id', authId);
    throw e;
  }
}

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith('--')) out[a.slice(2)] = argv[++i] ?? '';
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!process.env['DATABASE_URL']) throw new Error('Falta DATABASE_URL.');
  const config = new ConfigService({ DATABASE_URL: process.env['DATABASE_URL'] });
  const r = await crearUsuarioPrivilegiado(config, {
    email: args['email'] ?? '', fullName: args['name'] ?? '',
    ...(args['role'] ? { role: args['role'] as RolPrivilegiado } : {}),
    ...(args['password'] ? { password: args['password'] } : {}),
    ...(args['badge'] ? { badge: args['badge'] } : {}),
    ...(args['unidad'] ? { unidad: args['unidad'] } : {}),
  });
  console.log(`Usuario creado: ${r.email} (${r.role})`);
  if (!args['password']) console.log(`Contraseña temporal (se muestra solo ahora): ${r.password}`);
  await closeDbPools();
}

if (require.main === module) {
  main().catch(async (e) => { console.error(`Error: ${e.message}`); await closeDbPools(); process.exit(1); });
}

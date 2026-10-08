// =============================================================================
// poolsar (monolito) — Credenciales de login
// Reemplaza GoTrue (/admin/users, /token): usuarios y contraseñas viven en
// public.auth_credentials (migración 020). auth_id == users.auth_id == JWT sub.
// =============================================================================
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { SupabaseRestClient } from '../../common/supabase-rest.client';

export interface Credential {
  auth_id: string;
  email: string;
  phone: string | null;
  password_hash: string;
  app_metadata: Record<string, unknown>;
  user_metadata: Record<string, unknown>;
  banned_until: string | null;
}

export class EmailTakenError extends Error {
  constructor() { super('El email ya está registrado.'); }
}

export interface CreateCredentialInput {
  email: string;
  password: string;
  phone?: string;
  appMetadata?: Record<string, unknown>;
  userMetadata?: Record<string, unknown>;
}

// Coste de hashing de las contraseñas nuevas. Las de GoTrue (cost 10) siguen
// verificándose: bcrypt guarda el coste dentro del propio hash.
const BCRYPT_COST = 12;
// Hash de relleno para igualar el tiempo de respuesta cuando el email no existe
// (evita enumerar cuentas midiendo la latencia del login).
const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEeO5w6xk2z3b5Gm0YwWqzJrGZk7kQe3kXi';

@Injectable()
export class CredentialsService {
  private readonly db: SupabaseRestClient;

  constructor(config: ConfigService) {
    this.db = new SupabaseRestClient(config);
  }

  hash(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_COST);
  }

  /** Crea el usuario. Lanza EmailTakenError si el email ya existe. */
  async create(input: CreateCredentialInput): Promise<Credential> {
    const { data, error } = await this.db.from('auth_credentials').insert({
      email:         normalizeEmail(input.email),
      phone:         input.phone ?? null,
      password_hash: await this.hash(input.password),
      app_metadata:  input.appMetadata ?? {},
      user_metadata: input.userMetadata ?? {},
    }).select().single();
    if (error?.code === '23505') throw new EmailTakenError();
    if (error || !data) throw new Error(error?.message ?? 'No se pudo crear el usuario.');
    return data;
  }

  /** Devuelve la credencial si el email/contraseña son correctos y la cuenta no está bloqueada. */
  async verify(email: string, password: string): Promise<Credential | null> {
    const { data } = await this.db
      .from('auth_credentials').select('*').eq('email', normalizeEmail(email)).single();
    const ok = await bcrypt.compare(password, data?.password_hash ?? DUMMY_HASH);
    if (!data || !ok) return null;
    if (data.banned_until && new Date(data.banned_until) > new Date()) return null;
    await this.db.from('auth_credentials')
      .update({ last_sign_in_at: new Date().toISOString() }).eq('auth_id', data.auth_id);
    return data;
  }

  async findByAuthId(authId: string): Promise<Credential | null> {
    const { data } = await this.db.from('auth_credentials').select('*').eq('auth_id', authId).single();
    return data ?? null;
  }

  async findByEmail(email: string): Promise<Credential | null> {
    const { data } = await this.db
      .from('auth_credentials').select('*').eq('email', normalizeEmail(email)).single();
    return data ?? null;
  }

  /** Fusiona claves en app_metadata (p. ej. user_role, organizacion_id). */
  async updateAppMetadata(authId: string, patch: Record<string, unknown>): Promise<void> {
    const current = await this.findByAuthId(authId);
    if (!current) throw new Error('Usuario de autenticación no encontrado.');
    const { error } = await this.db.from('auth_credentials')
      .update({ app_metadata: { ...current.app_metadata, ...patch }, updated_at: new Date().toISOString() })
      .eq('auth_id', authId);
    if (error) throw new Error(error.message);
  }

  async setPassword(authId: string, password: string): Promise<void> {
    const { error } = await this.db.from('auth_credentials')
      .update({ password_hash: await this.hash(password), updated_at: new Date().toISOString() })
      .eq('auth_id', authId);
    if (error) throw new Error(error.message);
  }

  /** Borra el usuario y, por cascada, sus refresh tokens y resets. */
  async remove(authId: string): Promise<void> {
    await this.db.from('auth_credentials').delete().eq('auth_id', authId);
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

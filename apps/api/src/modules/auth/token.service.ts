// =============================================================================
// poolsar (monolito) — Emisión y rotación de tokens
// Access token: JWT HS256 con la MISMA forma que emitía GoTrue
//   { sub, email, aud, role, app_metadata: { user_role }, iat, exp }
// para que JwtAuthGuard, RolesGuard y los clientes no cambien.
// Refresh token: opaco, rotativo, solo se guarda su hash SHA-256.
// =============================================================================
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { SupabaseRestClient } from '../../common/supabase-rest.client';
import { Credential, CredentialsService } from './credentials.service';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

@Injectable()
export class TokenService {
  private readonly db: SupabaseRestClient;
  private readonly accessTtl: number;
  private readonly refreshTtlMs: number;

  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
    private readonly credentials: CredentialsService,
  ) {
    this.db = new SupabaseRestClient(config);
    this.accessTtl = Number(config.get('ACCESS_TOKEN_TTL_SECONDS', 3600));
    this.refreshTtlMs = Number(config.get('REFRESH_TOKEN_TTL_DAYS', 30)) * 86_400_000;
  }

  /** Sesión nueva (login): abre una familia de refresh tokens. */
  issue(cred: Credential): Promise<TokenPair> {
    return this.mint(cred, randomUUID());
  }

  /**
   * Rota el refresh token: el recibido queda revocado y se entrega uno nuevo de
   * la misma familia. Reutilizar uno ya rotado indica robo → se revoca la familia.
   */
  async rotate(refreshToken: string): Promise<TokenPair> {
    const hash = sha256(refreshToken);

    // UPDATE ... WHERE revoked_at IS NULL: atómico, solo una petición concurrente gana.
    const { data: claimed } = await this.db.from('auth_refresh_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('token_hash', hash)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString())
      .select('auth_id, family_id')
      .single();

    if (!claimed) {
      const { data: existing } = await this.db.from('auth_refresh_tokens')
        .select('family_id, revoked_at').eq('token_hash', hash).single();
      if (existing?.revoked_at) await this.revokeFamily(existing.family_id);
      throw new UnauthorizedException('Refresh token inválido o expirado.');
    }

    const cred = await this.credentials.findByAuthId(claimed.auth_id);
    if (!cred || (cred.banned_until && new Date(cred.banned_until) > new Date())) {
      await this.revokeFamily(claimed.family_id);
      throw new UnauthorizedException('Refresh token inválido o expirado.');
    }
    return this.mint(cred, claimed.family_id);
  }

  /** Cierra la sesión del dispositivo dueño del refresh token (toda su familia). */
  async revoke(refreshToken: string): Promise<void> {
    const { data } = await this.db.from('auth_refresh_tokens')
      .select('family_id').eq('token_hash', sha256(refreshToken)).single();
    if (data) await this.revokeFamily(data.family_id);
  }

  /** Cierra todas las sesiones del usuario (cambio de contraseña, baneo). */
  async revokeAll(authId: string): Promise<void> {
    await this.db.from('auth_refresh_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('auth_id', authId).is('revoked_at', null);
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.db.from('auth_refresh_tokens')
      .update({ revoked_at: new Date().toISOString() })
      .eq('family_id', familyId).is('revoked_at', null);
  }

  private async mint(cred: Credential, familyId: string): Promise<TokenPair> {
    const accessToken = await this.jwt.signAsync(
      {
        sub:           cred.auth_id,
        email:         cred.email,
        aud:           'authenticated',
        role:          'authenticated',
        app_metadata:  cred.app_metadata,
        user_metadata: cred.user_metadata,
      },
      { expiresIn: this.accessTtl },
    );

    const refreshToken = randomBytes(32).toString('base64url');
    const { error } = await this.db.from('auth_refresh_tokens').insert({
      auth_id:    cred.auth_id,
      family_id:  familyId,
      token_hash: sha256(refreshToken),
      expires_at: new Date(Date.now() + this.refreshTtlMs).toISOString(),
    });
    if (error) throw new Error(`No se pudo emitir el refresh token: ${error.message}`);

    return { accessToken, refreshToken, expiresIn: this.accessTtl };
  }
}

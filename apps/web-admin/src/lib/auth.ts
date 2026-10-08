// =============================================================================
// poolsar — sesión del panel contra la API propia (reemplaza supabase.auth)
// El login va a /api/v1/auth/login (Next lo reenvía a la API por rewrite) y el
// access token queda en una cookie que leen el middleware y fetchApi.
// =============================================================================
export const AUTH_COOKIE = 'poolsar-access-token';

export type LoginResult =
  | { ok: true; accessToken: string; refreshToken: string; expiresIn: number; userRole: string }
  | { ok: false; status: number };

export async function loginWithApi(email: string, password: string): Promise<LoginResult> {
  try {
    const res = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) return { ok: false, status: res.status };
    const b = await res.json();
    return {
      ok: true,
      accessToken: b.accessToken,
      refreshToken: b.refreshToken,
      expiresIn: b.expiresIn,
      userRole: b.user?.userRole ?? '',
    };
  } catch {
    return { ok: false, status: 0 };
  }
}

export function storeSession(accessToken: string, expiresIn: number): void {
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${AUTH_COOKIE}=${accessToken}; path=/; max-age=${expiresIn}; SameSite=Lax${secure}`;
}

export function clearSession(): void {
  document.cookie = `${AUTH_COOKIE}=; path=/; max-age=0`;
}

/** Cierra en la API la sesión recién abierta (p. ej. si el rol no tiene acceso a este panel). */
export async function revokeRefresh(refreshToken: string): Promise<void> {
  await fetch('/api/v1/auth/logout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  }).catch(() => undefined);
}

export function getAccessToken(): string {
  if (typeof document === 'undefined') return '';
  return document.cookie.split('; ').find((r) => r.startsWith(`${AUTH_COOKIE}=`))?.split('=')[1] ?? '';
}

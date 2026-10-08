// =============================================================================
// Verificación de JWT HS256 con Web Crypto (válido en el runtime edge del middleware).
// Comprueba firma y expiración; no depende de ninguna librería.
// =============================================================================
const b64urlToBytes = (s: string): Uint8Array<ArrayBuffer> => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

export interface JwtClaims {
  sub: string;
  exp?: number;
  app_metadata?: { user_role?: string };
  [k: string]: unknown;
}

/** Devuelve los claims si la firma y la expiración son válidas; null en cualquier otro caso. */
export async function verifyJwt(token: string, secret: string): Promise<JwtClaims | null> {
  try {
    const [h, p, sig] = token.split('.');
    if (!h || !p || !sig) return null;
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(h)));
    if (header.alg !== 'HS256') return null; // rechaza alg=none y otros

    const key = await crypto.subtle.importKey(
      'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'],
    );
    const ok = await crypto.subtle.verify('HMAC', key, b64urlToBytes(sig), new TextEncoder().encode(`${h}.${p}`));
    if (!ok) return null;

    const claims = JSON.parse(new TextDecoder().decode(b64urlToBytes(p))) as JwtClaims;
    if (claims.exp !== undefined && claims.exp * 1000 < Date.now()) return null;
    return claims;
  } catch {
    return null;
  }
}

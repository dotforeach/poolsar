// =============================================================================
// poolsar web-empresa — fetchApi
// Llamadas autenticadas al API con token del cookie
// =============================================================================
export async function fetchApi<T = unknown>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const token =
    typeof document !== 'undefined'
      ? document.cookie.split('; ').find(r => r.startsWith('sb-access-token='))?.split('=')[1]
      : undefined;

  const res = await fetch(
    `${process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4001/api/v1'}${path}`,
    {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options?.headers,
      },
    },
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? `Error ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}
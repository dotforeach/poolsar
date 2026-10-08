// =============================================================================
// poolsar web-empresa — fetchApi
// Llamadas autenticadas al API con token del cookie
// =============================================================================
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function getToken(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  return document.cookie
    .split('; ')
    .find(r => r.startsWith('poolsar-access-token='))
    ?.split('=')[1];
}

export async function fetchApi<T = unknown>(
  path: string,
  opts?: RequestInit,
): Promise<T> {
  const token = getToken();

  const res = await fetch(`/api/v1${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...opts?.headers,
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => res.statusText);
    throw new ApiError(res.status, body || `Error ${res.status}`);
  }

  const text = await res.text();
  return text ? (JSON.parse(text) as T) : (null as T);
}
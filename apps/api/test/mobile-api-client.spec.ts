// Lógica de sesión del cliente móvil (ApiClient): renovación única con refresh rotativo,
// no cerrar sesión por fallos de red y no reintentar /auth/*.
// Se ejecuta aquí con SecureStore y react-native simulados (no hay runner en las apps Expo).
const store = new Map<string, string>();
const emitted: string[] = [];

jest.mock('expo-secure-store', () => ({
  setItemAsync: async (k: string, v: string) => { store.set(k, v); },
  getItemAsync: async (k: string) => store.get(k) ?? null,
  deleteItemAsync: async (k: string) => { store.delete(k); },
}), { virtual: true });
jest.mock('react-native', () => ({ DeviceEventEmitter: { emit: (e: string) => { emitted.push(e); } } }), { virtual: true });

import { apiClient, ApiError, SESSION_EXPIRED_EVENT } from '../../mobile-conductor/src/services/api.service';

type Route = (url: string, init: any) => { status: number; body?: unknown } | Promise<{ status: number; body?: unknown }>;
const calls: Array<{ url: string; auth?: string; body?: any }> = [];
let route: Route;

beforeEach(async () => {
  store.clear(); emitted.length = 0; calls.length = 0;
  await apiClient.saveTokens('access-1', 'refresh-1', 'conductor', 'auth-1', 'pub-1');
  (global as any).fetch = jest.fn(async (url: string, init: any = {}) => {
    calls.push({ url, auth: init.headers?.Authorization, body: init.body ? JSON.parse(init.body) : undefined });
    const r = await route(url, init);
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body };
  });
});

const refreshCalls = () => calls.filter((c) => c.url.endsWith('/auth/refresh'));

describe('ApiClient — sesión', () => {
  it('ante un 401 renueva la sesión y reintenta la petición una vez con el token nuevo', async () => {
    route = (url, init) => {
      if (url.endsWith('/auth/refresh')) return { status: 200, body: { accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 3600 } };
      return init.headers.Authorization === 'Bearer access-2' ? { status: 200, body: { ok: true } } : { status: 401, body: {} };
    };
    await expect(apiClient.get('/users/me')).resolves.toEqual({ ok: true });
    expect(refreshCalls()).toHaveLength(1);
    expect(refreshCalls()[0]!.body).toEqual({ refreshToken: 'refresh-1' });
    expect(store.get('poolsar_access_token')).toBe('access-2');
    expect(store.get('poolsar_refresh_token')).toBe('refresh-2'); // el refresh rotó y se guardó
    expect(store.get('poolsar_public_user_id')).toBe('pub-1');     // conserva el resto de la sesión
  });

  it('varias peticiones con 401 simultáneas hacen UNA sola renovación (si no, el servidor revocaría la sesión)', async () => {
    let refrescado = false;
    route = async (url, init) => {
      if (url.endsWith('/auth/refresh')) {
        await new Promise((r) => setTimeout(r, 30));
        refrescado = true;
        return { status: 200, body: { accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 3600 } };
      }
      return refrescado && init.headers.Authorization === 'Bearer access-2' ? { status: 200, body: { n: url } } : { status: 401, body: {} };
    };
    const res = await Promise.all([apiClient.get('/a'), apiClient.get('/b'), apiClient.get('/c'), apiClient.get('/d')]);
    expect(res).toHaveLength(4);
    expect(refreshCalls()).toHaveLength(1);
  });

  it('si el servidor rechaza el refresh (401) borra la sesión y avisa para volver al login', async () => {
    route = (url) => (url.endsWith('/auth/refresh') ? { status: 401, body: {} } : { status: 401, body: {} });
    await expect(apiClient.get('/users/me')).rejects.toBeInstanceOf(ApiError);
    expect(store.size).toBe(0);
    expect(emitted).toEqual([SESSION_EXPIRED_EVENT]);
  });

  it('un corte de red durante el refresh NO cierra la sesión ni manda al login', async () => {
    route = (url) => {
      if (url.endsWith('/auth/refresh')) throw new Error('Network request failed');
      return { status: 401, body: {} };
    };
    await expect(apiClient.get('/users/me')).rejects.toMatchObject({ status: 401 });
    expect(store.get('poolsar_refresh_token')).toBe('refresh-1'); // intacto: se reintentará
    expect(store.get('poolsar_access_token')).toBe('access-1');
    expect(emitted).toEqual([]);
  });

  it('un 5xx del refresh tampoco cierra la sesión', async () => {
    route = (url) => (url.endsWith('/auth/refresh') ? { status: 503, body: {} } : { status: 401, body: {} });
    await expect(apiClient.get('/users/me')).rejects.toBeInstanceOf(ApiError);
    expect(store.get('poolsar_refresh_token')).toBe('refresh-1');
    expect(emitted).toEqual([]);
  });

  it('un 401 en /auth/login (contraseña incorrecta) no intenta renovar ni cierra sesión', async () => {
    route = () => ({ status: 401, body: { message: 'Email o contrasena incorrectos.' } });
    await expect(apiClient.post('/auth/login', { email: 'a@b.c', password: 'x' })).rejects.toMatchObject({ status: 401 });
    expect(refreshCalls()).toHaveLength(0);
    expect(emitted).toEqual([]);
  });

  it('no reintenta en bucle: si tras renovar sigue el 401, falla', async () => {
    route = (url) => (url.endsWith('/auth/refresh')
      ? { status: 200, body: { accessToken: 'access-2', refreshToken: 'refresh-2', expiresIn: 3600 } }
      : { status: 401, body: {} });
    await expect(apiClient.get('/users/me')).rejects.toBeInstanceOf(ApiError);
    expect(refreshCalls()).toHaveLength(1);
  });

  it('logoutServer revoca el refresh token guardado y onTokensCleared se invoca al limpiar', async () => {
    route = () => ({ status: 200, body: {} });
    let cerrado = 0;
    apiClient.onTokensCleared = () => { cerrado++; };
    await apiClient.logoutServer();
    expect(calls.find((c) => c.url.endsWith('/auth/logout'))!.body).toEqual({ refreshToken: 'refresh-1' });
    await apiClient.clearTokens();
    expect(cerrado).toBe(1);
    expect(store.size).toBe(0);
  });
});

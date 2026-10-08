// =============================================================================
// poolsar v0.1.0 — Servicio HTTP base para la app mobile
// Todas las llamadas a la API pasan por aquí.
// Maneja: auth headers, refresh automático de token, errores globales.
// =============================================================================
import * as SecureStore from 'expo-secure-store';
import { DeviceEventEmitter } from 'react-native';

// Evento global que dispara el logout automático cuando el refresh también expiró
export const SESSION_EXPIRED_EVENT = 'poolsar_session_expired';

const API_BASE = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:4001/api/v1';

// Claves de almacenamiento seguro
const KEYS = {
  accessToken: 'poolsar_access_token',
  refreshToken: 'poolsar_refresh_token',
  userRole: 'poolsar_user_role',
  userId: 'poolsar_user_id',
  publicUserId: 'poolsar_public_user_id',
} as const;

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  // ---------------------------------------------------------------------------
  // Tokens
  // ---------------------------------------------------------------------------
  async saveTokens(accessToken: string, refreshToken: string, role: string, userId: string, publicUserId?: string | null) {
    await Promise.all([
      SecureStore.setItemAsync(KEYS.accessToken, accessToken),
      SecureStore.setItemAsync(KEYS.refreshToken, refreshToken),
      SecureStore.setItemAsync(KEYS.userRole, role),
      SecureStore.setItemAsync(KEYS.userId, userId),
      publicUserId
        ? SecureStore.setItemAsync(KEYS.publicUserId, publicUserId)
        : Promise.resolve(),
    ]);
  }

  async clearTokens() {
    await Promise.all(Object.values(KEYS).map((k) => SecureStore.deleteItemAsync(k)));
    this.onTokensCleared?.();
  }

  async getAccessToken(): Promise<string | null> {
    return await SecureStore.getItemAsync(KEYS.accessToken);
  }

  async getUserRole(): Promise<string | null> {
    return await SecureStore.getItemAsync(KEYS.userRole);
  }

  async getPublicUserId(): Promise<string | null> {
    return await SecureStore.getItemAsync(KEYS.publicUserId);
  }

  // ---------------------------------------------------------------------------
  // Fetch con auth automático y refresh en 401
  // ---------------------------------------------------------------------------
  private async fetchWithAuth<T>(
    path: string,
    options: RequestInit = {},
    retry: boolean = true,
  ): Promise<T> {
    const token = await this.getAccessToken();

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        ...(options.method !== 'DELETE' ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    // Token expirado — intentar renovar una vez (los endpoints /auth/* no se reintentan:
    // un 401 en /auth/login es "contraseña incorrecta", no "sesión vencida")
    if (response.status === 401 && retry && !path.startsWith('/auth/')) {
      const refreshed = await this.refreshSession();
      if (refreshed) {
        return this.fetchWithAuth<T>(path, options, false);
      }
      // Refresh falló. Si el servidor invalidó la sesión (tokens ya borrados) se avisa para
      // volver al login; si fue solo un corte de red los tokens siguen y se reintentará.
      if (!(await this.getAccessToken())) DeviceEventEmitter.emit(SESSION_EXPIRED_EVENT);
      throw new ApiError(401, 'Sesión expirada. Inicia sesión nuevamente.');
    }

    // Si no es 2xx, lanzar error
    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Error de red.' }));
      throw new ApiError(response.status, error.message ?? 'Error desconocido.');
    }

    // 204 No Content
    if (response.status === 204) return undefined as T;

    return await response.json();
  }

  /** Se invoca al borrar los tokens (logout / sesión vencida). Lo usa el WebSocket para cerrarse. */
  onTokensCleared?: () => void;

  private refreshing: Promise<boolean> | null = null;

  /**
   * Renueva la sesión con el refresh token. Una sola renovación a la vez: el servidor
   * rota el refresh token en cada uso y reutilizar uno ya rotado revoca la sesión,
   * así que dos peticiones con 401 simultáneas NO deben refrescar por separado.
   */
  refreshSession(): Promise<boolean> {
    if (!this.refreshing) {
      this.refreshing = this.tryRefresh().finally(() => { this.refreshing = null; });
    }
    return this.refreshing;
  }

  private async tryRefresh(): Promise<boolean> {
    try {
      const refreshToken = await SecureStore.getItemAsync(KEYS.refreshToken);
      if (!refreshToken) return false;

      const res = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      // Solo un rechazo explícito del servidor cierra la sesión; un fallo de red o un
      // 5xx no debe desloguear al usuario.
      if (res.status === 401 || res.status === 400) {
        await this.clearTokens();
        return false;
      }
      if (!res.ok) return false;

      const { accessToken, refreshToken: newRefreshToken } = await res.json();
      const role = await this.getUserRole() ?? '';
      const userId = await SecureStore.getItemAsync(KEYS.userId) ?? '';
      const publicUserId = await this.getPublicUserId();

      await this.saveTokens(accessToken, newRefreshToken, role, userId, publicUserId);
      return true;
    } catch {
      return false; // sin red
    }
  }

  /** Cierra la sesión en el servidor (revoca el refresh token) antes de borrar los tokens locales. */
  async logoutServer(): Promise<void> {
    const refreshToken = await SecureStore.getItemAsync(KEYS.refreshToken);
    if (!refreshToken) return;
    await fetch(`${this.baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    }).catch(() => undefined);
  }

  // Métodos públicos
  async get<T>(path: string) {
    return this.fetchWithAuth<T>(path);
  }
  
  async post<T>(path: string, body?: unknown) {
    return this.fetchWithAuth<T>(path, { method: 'POST', body: JSON.stringify(body) });
  }
  
  async patch<T>(path: string, body?: unknown) {
    return this.fetchWithAuth<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
  }
  
  async delete<T>(path: string) {
    return this.fetchWithAuth<T>(path, { method: 'DELETE' });
  }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export const apiClient = new ApiClient(API_BASE);

// ---------------------------------------------------------------------------
// Servicios por dominio — usados en los hooks de React Query
// ---------------------------------------------------------------------------

export const authService = {
  login: (email: string, password: string) =>
    apiClient.post<{ accessToken: string; refreshToken: string; expiresIn: number; user: { id: string; email: string; userRole: string } }>('/auth/login', { email, password }),
  register: (data: { email: string; password: string; fullName: string; role: 'conductor' | 'pasajero'; phone?: string }) =>
    apiClient.post('/auth/register', data),
  logout: () => apiClient.logoutServer(),
  forgotPassword: (email: string) => apiClient.post('/auth/forgot-password', { email }),
};

export const usersService = {
  getMiPerfil: () => apiClient.get('/users/me'),
  actualizarPerfil: (data: unknown) => apiClient.patch('/users/me', data),
  getContactos: () => apiClient.get('/users/me/contactos-emergencia'),
  crearContacto: (data: unknown) => apiClient.post('/users/me/contactos-emergencia', data),
  eliminarContacto: (id: string) => apiClient.delete(`/users/me/contactos-emergencia/${id}`),
  getDocumentos: () => apiClient.get('/users/me/documentos'),
  subirDocumento: (data: unknown) => apiClient.post('/users/me/documentos', data),
};

export const ridesService = {
  crear: (data: unknown) => apiClient.post('/rides', data),
  buscar: (params: Record<string, unknown>) => apiClient.get(`/rides/buscar?${new URLSearchParams(params as Record<string, string>).toString()}`),
  misRides: () => apiClient.get('/rides/mis-rides'),
  actualizar: (id: string, data: unknown) => apiClient.patch(`/rides/${id}/estado`, data),
  solicitar: (id: string, data: unknown) => apiClient.post(`/rides/${id}/solicitar`, data),
  enviarUbicacion: (id: string, data: { lat: number; lng: number; velocidadKmh?: number; rumbo?: number; precisionM?: number }) =>
    apiClient.post(`/rides/${id}/ubicacion`, data),
};

export const sosService = {
  activar: (data: unknown) => apiClient.post('/sos', data),
  actualizarUbicacion: (data: unknown) => apiClient.post('/sos/ubicacion', data),
};

export const vehiclesService = {
  getVehiculos: () => apiClient.get('/vehicles'),
  crear: (data: unknown) => apiClient.post('/vehicles', data),
  actualizar: (id: string, data: unknown) => apiClient.patch(`/vehicles/${id}`, data),
  toggleActivo: (id: string, activo: boolean) => apiClient.patch(`/vehicles/${id}/activar`, { activo }),
};

export const telemetryService = {
  enviarBatch: (data: unknown) => apiClient.post('/telemetry/batch', data),
  enviarResumen: (data: unknown) => apiClient.post('/telemetry/resumen', data),
};

export const notificacionesService = {
  listar: (limit = 20) => apiClient.get<Record<string, unknown>[]>(`/notificaciones?limit=${limit}`),
  marcarLeida: (id: string) => apiClient.patch(`/notificaciones/${id}/leida`),
  marcarTodasLeidas: () => apiClient.post('/notificaciones/leer-todas'),
};

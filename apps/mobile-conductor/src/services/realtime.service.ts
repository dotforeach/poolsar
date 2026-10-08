// =============================================================================
// poolsar — Conexión de tiempo real compartida (WebSocket)
// Una sola conexión por sesión, usada por las notificaciones y el mapa del ride.
// Reemplaza a Supabase Realtime. El token se lee de SecureStore en cada (re)conexión
// y, si el servidor lo rechaza, se intenta renovar la sesión antes de reconectar.
// =============================================================================
import { connectRealtime, type Socket } from '@poolsar/realtime';
import { apiClient } from './api.service';

const API_BASE = process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:4001/api/v1';

let socket: Socket | null = null;

export function getRealtime(): Socket {
  if (!socket) {
    socket = connectRealtime({
      url: API_BASE,
      getToken: () => apiClient.getAccessToken(),
      onAuthError: async () => { await apiClient.refreshSession(); },
    });
  }
  return socket;
}

export function closeRealtime(): void {
  socket?.close();
  socket = null;
}

// Al cerrar sesión se cierra también el WebSocket.
apiClient.onTokensCleared = closeRealtime;

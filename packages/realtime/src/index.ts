// =============================================================================
// @poolsar/realtime — cliente del tiempo real (reemplaza Supabase Realtime)
// =============================================================================
// Uso:
//   const socket = connectRealtime({ url: API_ORIGIN, getToken: () => token });
//   socket.on('sos', ({ op, new: row }) => ...);
//   socket.on('notificacion', ...); socket.on('ubicacion', ...);
//   socket.on('resync', () => recargar datos);   // tras un corte de la BD
//   await joinRide(socket, rideId);               // para seguir un viaje
//
// socket.io NO reintenta solo cuando el servidor rechaza el handshake (token
// vencido) ni cuando el servidor cierra la sesión al expirar el token. Este
// módulo cubre ambos casos pidiendo un token nuevo con `getToken` y reconectando.
// =============================================================================
import { io, type Socket } from 'socket.io-client';

export type { Socket };

export const REALTIME_PATH = '/api/v1/realtime';

export type TokenProvider = () => string | null | undefined | Promise<string | null | undefined>;

export interface RealtimeOptions {
  /** Origen de la API (sin /api/v1), p. ej. https://api.poolsar.app */
  url: string;
  /** Devuelve el access token vigente; se llama en cada (re)conexión. */
  getToken: TokenProvider;
  /** Se invoca cuando el servidor rechaza el token; úsalo para refrescar la sesión. */
  onAuthError?: (reason: 'token_expired' | 'unauthorized') => void | Promise<void>;
}

export type ChangeOp = 'INSERT' | 'UPDATE';
export interface ChangePayload<T = Record<string, any>> {
  op: ChangeOp;
  new: T;
  /** true si la fila superó el límite de NOTIFY: solo trae ids, recarga por id. */
  truncated: boolean;
}

/** Origen de la API a partir de una URL base que puede incluir `/api/v1`. */
export function apiOrigin(apiUrl: string): string {
  try {
    return new URL(apiUrl).origin;
  } catch {
    return apiUrl.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');
  }
}

export function connectRealtime(opts: RealtimeOptions): Socket {
  const socket = io(apiOrigin(opts.url), {
    path: REALTIME_PATH,
    transports: ['websocket'],
    autoConnect: true,
    reconnectionDelayMax: 10_000,
    // Se evalúa en cada intento: siempre viaja el token más reciente.
    auth: (cb) => {
      Promise.resolve(opts.getToken())
        .then((token) => cb({ token: token ?? '' }))
        .catch(() => cb({ token: '' }));
    },
  });

  let retries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const retryLater = () => {
    if (timer) return;
    const delay = Math.min(30_000, 1000 * 2 ** retries++);
    timer = setTimeout(() => { timer = undefined; socket.connect(); }, delay);
  };

  socket.on('connect', () => { retries = 0; });

  // Handshake rechazado por el middleware: no hay reconexión automática.
  socket.on('connect_error', async (err) => {
    if (err.message === 'token_expired' || err.message === 'unauthorized') {
      await opts.onAuthError?.(err.message);
      retryLater();
    }
  });

  // El servidor cierra al expirar el token ('token:expired' + disconnect).
  socket.on('disconnect', async (reason) => {
    if (reason === 'io server disconnect') {
      await opts.onAuthError?.('token_expired');
      retryLater();
    }
  });

  return socket;
}

/** Empieza a recibir 'ubicacion' de un viaje. Resuelve true si el servidor lo autoriza. */
export async function joinRide(socket: Socket, rideId: string): Promise<boolean> {
  const res = await socket.timeout(5000).emitWithAck('ride:join', { rideId }).catch(() => ({ ok: false }));
  return !!res?.ok;
}

export function leaveRide(socket: Socket, rideId: string): void {
  socket.emit('ride:leave', { rideId });
}

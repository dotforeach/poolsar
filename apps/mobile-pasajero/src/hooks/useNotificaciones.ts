// =============================================================================
// poolsar — Hook useNotificaciones
// Notificaciones in-app en tiempo real por WebSocket propio (antes Supabase Realtime).
// La lista y el marcado de leídas pasan por la API: /notificaciones.
// Evita depender solo de Ntfy (que requiere el celular registrado).
//
//   const { notificaciones, noLeidas, marcarLeida } = useNotificaciones();
// =============================================================================
import { useState, useEffect, useCallback } from 'react';
import { useAuthStore }                from '../store/auth.store';
import { notificacionesService }       from '../services/api.service';
import { getRealtime }                 from '../services/realtime.service';

export interface Notificacion {
  id:         string;
  tipo:       string;
  titulo:     string;
  cuerpo:     string;
  datos:      Record<string, unknown> | null;
  leida:      boolean;
  creada_en:  string;
}

const aNotificacion = (n: Record<string, unknown>): Notificacion => ({
  id:        String(n['id']),
  tipo:      String(n['tipo'] ?? ''),
  titulo:    String(n['titulo'] ?? ''),
  cuerpo:    String(n['cuerpo'] ?? ''),
  datos:     (n['datos'] as Record<string, unknown>) ?? null,
  leida:     Boolean(n['leida']),
  creada_en: String(n['created_at'] ?? new Date().toISOString()),
});

export function useNotificaciones() {
  const { isAuthenticated } = useAuthStore();
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);

  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  // Últimas 20 notificaciones
  const cargar = useCallback(async () => {
    try {
      const data = await notificacionesService.listar(20);
      setNotificaciones((data ?? []).map(aNotificacion));
    } catch { /* sin red: se reintenta al reconectar */ }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) { setNotificaciones([]); return; }
    void cargar();

    // Nuevas notificaciones llegan sin recargar
    const socket = getRealtime();
    const onNueva = ({ op, new: fila, truncated }: { op: string; new: Record<string, unknown>; truncated?: boolean }) => {
      if (op !== 'INSERT') return;
      if (truncated) { void cargar(); return; }
      setNotificaciones((prev) => [aNotificacion({ ...fila, leida: false }), ...prev].slice(0, 20));
    };
    const onResync = () => { void cargar(); }; // tras un corte pudo perderse alguna
    socket.on('notificacion', onNueva);
    socket.on('resync', onResync);
    return () => { socket.off('notificacion', onNueva); socket.off('resync', onResync); };
  }, [isAuthenticated, cargar]);

  const marcarLeida = async (notificacionId: string) => {
    await notificacionesService.marcarLeida(notificacionId);
    setNotificaciones((prev) => prev.map((n) => n.id === notificacionId ? { ...n, leida: true } : n));
  };

  const marcarTodasLeidas = async () => {
    await notificacionesService.marcarTodasLeidas();
    setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })));
  };

  return { notificaciones, noLeidas, marcarLeida, marcarTodasLeidas };
}

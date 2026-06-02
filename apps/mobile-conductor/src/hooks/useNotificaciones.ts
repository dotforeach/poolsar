// @ts-nocheck
// =============================================================================
// poolsar v0.2.0 — Hook useNotificaciones
// Notificaciones in-app en tiempo real via Supabase Realtime.
// Se suscribe a la tabla notificaciones del usuario autenticado.
// Evita depender solo de Ntfy (que requiere el celular registrado).
//
// Uso en ambas apps:
//   const { notificaciones, noLeidas, marcarLeida } = useNotificaciones();
//
// apps/mobile-conductor/src/hooks/useNotificaciones.ts
// apps/mobile-pasajero/src/hooks/useNotificaciones.ts
// =============================================================================
import { useState, useEffect, useRef } from 'react';
import { createClient }                from '@supabase/supabase-js';
import { useAuthStore }                from '../store/auth.store';

const SUPABASE_URL = process.env['EXPO_PUBLIC_SUPABASE_URL']!;
const SUPABASE_KEY = process.env['EXPO_PUBLIC_SUPABASE_ANON_KEY']!;

export interface Notificacion {
  id:         string;
  tipo:       string;
  titulo:     string;
  cuerpo:     string;
  datos:      Record<string, unknown> | null;
  leida:      boolean;
  creada_en:  string;
}

export function useNotificaciones() {
  const { isAuthenticated, publicUserId: userId } = useAuthStore();
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const supabaseRef = useRef(createClient(SUPABASE_URL, SUPABASE_KEY));

  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  // ---------------------------------------------------------------------------
  // Carga inicial de las últimas 20 notificaciones
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!isAuthenticated || !userId) return;

    supabaseRef.current
      .from('notificaciones')
      .select('id, tipo, titulo, cuerpo, datos, leida, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => {
        setNotificaciones(
          (data ?? []).map((n: Record<string, unknown>) => ({
            id:        String(n['id']),
            tipo:      String(n['tipo'] ?? ''),
            titulo:    String(n['titulo'] ?? ''),
            cuerpo:    String(n['cuerpo'] ?? ''),
            datos:     (n['datos'] as Record<string, unknown>) ?? null,
            leida:     Boolean(n['leida']),
            creada_en: String(n['created_at'] ?? ''),
          }))
        );
      });
  }, [isAuthenticated, userId]);

  // ---------------------------------------------------------------------------
  // Realtime — nuevas notificaciones llegan sin recargar
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!isAuthenticated || !userId) return;

    const channel = supabaseRef.current
      .channel(`notificaciones-${userId}`)
      .on(
        'postgres_changes',
        {
          event:  'INSERT',
          schema: 'public',
          table:  'notificaciones',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const n = payload.new as Record<string, unknown>;
          const nueva: Notificacion = {
            id:        String(n['id']),
            tipo:      String(n['tipo'] ?? ''),
            titulo:    String(n['titulo'] ?? ''),
            cuerpo:    String(n['cuerpo'] ?? ''),
            datos:     (n['datos'] as Record<string, unknown>) ?? null,
            leida:     false,
            creada_en: String(n['created_at'] ?? new Date().toISOString()),
          };
          // Agregar al inicio y limitar a 20
          setNotificaciones((prev) => [nueva, ...prev].slice(0, 20));
        },
      )
      .subscribe();

    return () => { supabaseRef.current.removeChannel(channel); };
  }, [isAuthenticated, userId]);

  // ---------------------------------------------------------------------------
  // Marcar como leída
  // ---------------------------------------------------------------------------
  const marcarLeida = async (notificacionId: string) => {
    await supabaseRef.current
      .from('notificaciones')
      .update({ leida: true })
      .eq('id', notificacionId);

    setNotificaciones((prev) =>
      prev.map((n) => n.id === notificacionId ? { ...n, leida: true } : n)
    );
  };

  const marcarTodasLeidas = async () => {
    if (!userId) return;
    await supabaseRef.current
      .from('notificaciones')
      .update({ leida: true })
      .eq('user_id', userId)
      .eq('leida', false);

    setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: true })));
  };

  return { notificaciones, noLeidas, marcarLeida, marcarTodasLeidas };
}

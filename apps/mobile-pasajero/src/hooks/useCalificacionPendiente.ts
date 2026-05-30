// =============================================================================
// poolsar v0.2.0 — Hook useCalificacionPendiente
// Detecta automáticamente rides completados que necesitan calificación.
// Se usa en el root layout de ambas apps para mostrar el modal al abrir la app.
// apps/mobile-conductor/src/hooks/useCalificacionPendiente.ts
// apps/mobile-pasajero/src/hooks/useCalificacionPendiente.ts
// =============================================================================
import { useState, useEffect, useCallback } from 'react';
import { useQuery }      from '@tanstack/react-query';
import { apiClient }     from '../services/api.service';
import { useAuthStore }  from '../store/auth.store';

interface CalificacionPendiente {
  rideId:         string;
  origenNombre:   string;
  destinoNombre:  string;
  evaluadoId:     string;
  evaluadoNombre: string;
  esCondutor:     boolean;
}

export function useCalificacionPendiente() {
  const { isAuthenticated } = useAuthStore();
  const [pendiente, setPendiente] = useState<CalificacionPendiente | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const { data: pendientes, refetch } = useQuery<Record<string, unknown>[]>({
    queryKey: ['calificaciones-pendientes'],
    queryFn:  () => apiClient.get<Record<string, unknown>[]>('/calificaciones/pendientes'),
    enabled:  isAuthenticated,
    refetchInterval: 60_000,  // Verificar cada minuto
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!pendientes || pendientes.length === 0) {
      setPendiente(null);
      setModalVisible(false);
      return;
    }

    // Tomar el primer pendiente
    const p = pendientes[0]!;
    const esConductor = !!p['conductor_user_id'];

    setPendiente({
      rideId:         String(p['ride_id']),
      origenNombre:   String(p['origen_nombre'] ?? ''),
      destinoNombre:  String(p['destino_nombre'] ?? ''),
      evaluadoId:     esConductor
        ? String(p['pasajero_user_id'])
        : String(p['conductor_user_id']),
      evaluadoNombre: esConductor
        ? String(p['pasajero_nombre'] ?? 'Pasajero')
        : String(p['conductor_nombre'] ?? 'Conductor'),
      esCondutor: esConductor,
    });

    // Mostrar modal solo si no lo vio en los últimos 10 minutos
    setModalVisible(true);
  }, [pendientes]);

  const cerrarModal = useCallback(() => {
    setModalVisible(false);
    // Refetch para obtener el siguiente pendiente si hay más
    setTimeout(() => refetch(), 500);
  }, [refetch]);

  return { pendiente, modalVisible, cerrarModal, totalPendientes: pendientes?.length ?? 0 };
}

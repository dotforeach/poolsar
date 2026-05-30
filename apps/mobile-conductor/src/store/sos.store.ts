// =============================================================================
// poolsar v0.1.0 - Store de SOS con Zustand
// Maneja el estado global de la alerta de pánico
// =============================================================================
import { create } from 'zustand';

export interface AlertaSos {
  id: string;
  rideId?: string | null;
  lat: number;
  lng: number;
  estado: 'activa' | 'en_curso' | 'resuelta' | 'cancelada';
  createdAt: string;
  updatedAt: string;
}

interface SosState {
  // Estado actual
  alertaActiva: AlertaSos | null;
  historialAlertas: AlertaSos[];
  sosActivo: boolean;
  
  // Acciones
  setAlertaActiva: (alerta: AlertaSos | null) => void;
  agregarAlHistorial: (alerta: AlertaSos) => void;
  limpiarAlertaActiva: () => void;
  setSosActivo: (activo: boolean) => void;
  actualizarUbicacionAlerta: (id: string, lat: number, lng: number) => void;
  reset: () => void;
}

export const useSOSStore = create<SosState>()((set, get) => ({
  // Estado inicial
  alertaActiva: null,
  historialAlertas: [],
  sosActivo: false,

  // Acciones
  setAlertaActiva: (alerta) => {
    set({ alertaActiva: alerta, sosActivo: !!alerta });
    if (alerta) {
      get().agregarAlHistorial(alerta);
    }
  },

  agregarAlHistorial: (alerta) => {
    set((state) => ({
      historialAlertas: [alerta, ...state.historialAlertas].slice(0, 50),
    }));
  },

  limpiarAlertaActiva: () => {
    set({ alertaActiva: null, sosActivo: false });
  },

  setSosActivo: (activo) => {
    set({ sosActivo: activo });
  },

  actualizarUbicacionAlerta: (id, lat, lng) => {
    set((state) => ({
      alertaActiva: state.alertaActiva?.id === id
        ? { ...state.alertaActiva, lat, lng }
        : state.alertaActiva,
      historialAlertas: state.historialAlertas.map((alerta) =>
        alerta.id === id ? { ...alerta, lat, lng } : alerta
      ),
    }));
  },

  reset: () => {
    set({
      alertaActiva: null,
      historialAlertas: [],
      sosActivo: false,
    });
  },
}));

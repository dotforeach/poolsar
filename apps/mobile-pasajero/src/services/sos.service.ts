// =============================================================================
// poolsar v0.1.0 - Servicio SOS para la app mobile
// Maneja las llamadas a la API relacionadas con alertas de pánico
// =============================================================================
import { apiClient } from './api.service';

export interface CreateSosDto {
  rideId?: string;
  lat: number;
  lng: number;
}

export interface UpdateUbicacionSosDto {
  sosId: string;
  lat: number;
  lng: number;
  velocidadKmh?: number;
}

export interface AlertaSosResponse {
  id: string;
  userId: string;
  rideId: string | null;
  lat: number;
  lng: number;
  estado: 'activa' | 'en_curso' | 'resuelta' | 'cancelada';
  createdAt: string;
  updatedAt: string;
}

export const sosService = {
  activar: async (dto: CreateSosDto): Promise<AlertaSosResponse> => {
    return apiClient.post<AlertaSosResponse>('/sos/activar', dto);
  },

  actualizarUbicacion: async (data: UpdateUbicacionSosDto): Promise<void> => {
    return apiClient.post('/sos/ubicacion', data);
  },

  getAlertaActiva: async (): Promise<AlertaSosResponse | null> => {
    try {
      return await apiClient.get<AlertaSosResponse>('/sos/activa');
    } catch (error: any) {
      if (error.status === 404) return null;
      throw error;
    }
  },

  cancelar: async (sosId: string): Promise<void> => {
    return apiClient.post(`/sos/${sosId}/cancelar`);
  },

  resolver: async (sosId: string): Promise<void> => {
    return apiClient.post(`/sos/${sosId}/resolver`);
  },

  getHistorial: async (limit = 20, offset = 0): Promise<AlertaSosResponse[]> => {
    return apiClient.get(`/sos/historial?limit=${limit}&offset=${offset}`);
  },
};

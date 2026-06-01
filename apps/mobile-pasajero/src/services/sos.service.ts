// =============================================================================
// poolsar v0.2.2 — App Conductor: Servicio SOS
// Fix: rutas corregidas para coincidir con el API
//   POST /sos (no /sos/activar)
//   POST /sos/ubicacion
//   PATCH /sos/:id
// =============================================================================
import { apiClient } from './api.service';

export interface CreateSosDto {
  rideId?: string;
  lat:     number;
  lng:     number;
}

export interface UpdateUbicacionSosDto {
  sosId:          string;
  lat:            number;
  lng:            number;
  velocidadKmh?:  number;
}

export interface AlertaSosResponse {
  id:        string;
  userId:    string;
  rideId:    string | null;
  lat:       number;
  lng:       number;
  estado:    'activo' | 'atendido' | 'falsa_alarma' | 'cancelado';
  createdAt: string;
  updatedAt: string;
}

export const sosService = {
  // POST /sos
  activar: async (dto: CreateSosDto): Promise<AlertaSosResponse> => {
    return apiClient.post<AlertaSosResponse>('/sos', dto);
  },

  // POST /sos/ubicacion
  actualizarUbicacion: async (data: UpdateUbicacionSosDto): Promise<void> => {
    return apiClient.post('/sos/ubicacion', data);
  },

  // PATCH /sos/:id  (cancelar = estado: 'cancelado')
  cancelar: async (sosId: string): Promise<void> => {
    return apiClient.patch(`/sos/${sosId}`, { estado: 'cancelado' });
  },
};
import { SupabaseRestClient } from '../../common/supabase-rest.client';
// =============================================================================
// poolsar v0.1.0 — Endpoint de actualización de ubicación GPS en tiempo real
// POST /api/v1/sos/ubicacion — conductor envía su posición durante SOS activo
// POST /api/v1/rides/ubicacion — conductor envía posición durante ride activo
// Se agrega al SosController y RidesController existentes.
// apps/api/src/modules/sos/sos-location.service.ts
// =============================================================================
import { Injectable, Logger }  from '@nestjs/common';
import { ConfigService }        from '@nestjs/config';

export interface UpdateLocationPayload {
  rideId?:      string;
  sosId?:       string;
  lat:          number;
  lng:          number;
  velocidadKmh?: number;
}

@Injectable()
export class LocationService {
  private readonly logger   = new Logger(LocationService.name);
  private readonly supabase: SupabaseRestClient;

  constructor(private readonly config: ConfigService) {
    this.supabase = new SupabaseRestClient(this.config);
  }

  /**
   * Actualiza ubicación del conductor durante un ride activo.
   * Inserta en ubicaciones_tiempo_real (Supabase Realtime lo transmite al pasajero).
   */
  async actualizarUbicacionRide(
    conductorAuthId: string,
    payload:         UpdateLocationPayload,
  ): Promise<void> {
    const { data: user } = await this.supabase
      .from('users').select('id').eq('auth_id', conductorAuthId).single();
    if (!user || !payload.rideId) return;

    const { data: conductor } = await this.supabase
      .from('conductores').select('id').eq('user_id', user.id).single();

    if (!conductor) return;

    await this.supabase.from('ubicaciones_tiempo_real').insert({
      ride_id:      payload.rideId,
      conductor_id: conductor.id,
      lat:          payload.lat,
      lng:          payload.lng,
      velocidad_kmh: payload.velocidadKmh ?? null,
    });
  }

  /**
   * Actualiza ubicación durante un SOS activo.
   * Inserta en sos_ubicaciones para historial del agente.
   */
  async actualizarUbicacionSos(
    userId:  string,
    payload: UpdateLocationPayload,
  ): Promise<void> {
    if (!payload.sosId) return;

    await this.supabase.from('sos_ubicaciones').insert({
      sos_id:       payload.sosId,
      lat:          payload.lat,
      lng:          payload.lng,
      velocidad_kmh: payload.velocidadKmh ?? null,
    });

    // Actualizar también la posición principal del SOS (para el mapa del agente)
    await this.supabase
      .from('sos_alertas')
      .update({ lat: payload.lat, lng: payload.lng })
      .eq('id', payload.sosId)
      .eq('estado', 'activo');
  }
}

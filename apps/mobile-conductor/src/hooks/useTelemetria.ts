// @ts-nocheck
// =============================================================================
// poolsar v0.1.0 — Hook useTelemetria
// Captura acelerómetro + GPS del celular durante un ride activo.
// Detecta eventos peligrosos y los envía en batch a la API cada 60 segundos.
// apps/mobile-conductor/src/hooks/useTelemetria.ts
// =============================================================================
import { useEffect, useRef, useCallback, useState } from 'react';
import { Accelerometer }     from 'expo-sensors';
import * as Location         from 'expo-location';
import { telemetryService }  from '../services/api.service';
import type { TelemetryEventType } from '@poolsar/types';

interface PuntoGps {
  lat: number; lng: number;
  velocidadKmh: number;
  acelerometroX: number; acelerometroY: number; acelerometroZ: number;
  rumbo: number;
  timestamp: string;
}

interface EventoDetectado {
  tipo:          TelemetryEventType;
  severidad:     1 | 2 | 3;
  lat:           number;
  lng:           number;
  velocidadKmh?: number;
  valorSensor?:  number;
}

// Umbrales para detección de eventos
const UMBRALES = {
  frenada_brusca:      { leve: 0.4, moderado: 0.7, severo: 1.0  }, // g
  aceleracion_brusca:  { leve: 0.3, moderado: 0.6, severo: 0.9  },
  curva_pronunciada:   { leve: 0.3, moderado: 0.5, severo: 0.75 },
  exceso_velocidad_kmh:{ leve: 90,  moderado: 110, severo: 130   },
};

export function useTelemetria(rideId: string | undefined, activo: boolean) {
  const puntosBuffer    = useRef<PuntoGps[]>([]);
  const eventosBuffer   = useRef<EventoDetectado[]>([]);
  const accelActual     = useRef({ x: 0, y: 0, z: 0 });
  const ubicActual      = useRef<{ lat: number; lng: number; velocidadKmh: number; rumbo: number } | null>(null);
  const [scoreLocal, setScoreLocal] = useState(100);
  const penalizacionAcum = useRef(0);

  // ---------------------------------------------------------------------------
  // Detección de eventos con el acelerómetro
  // ---------------------------------------------------------------------------
  const detectarEvento = useCallback((x: number, y: number, z: number) => {
    if (!ubicActual.current || !activo) return;

    const { lat, lng, velocidadKmh } = ubicActual.current;
    const magnitudFreno  = Math.abs(y);  // Eje Y = adelante/atrás
    const magnitudCurva  = Math.abs(x);  // Eje X = lateral
    const magnitudAcel   = y > 0 ? y : 0;

    const detectar = (
      tipo: TelemetryEventType,
      valor: number,
      umbrales: { leve: number; moderado: number; severo: number },
    ) => {
      if (valor < umbrales.leve) return;
      const severidad: 1 | 2 | 3 =
        valor >= umbrales.severo   ? 3 :
        valor >= umbrales.moderado ? 2 : 1;

      eventosBuffer.current.push({ tipo, severidad, lat, lng, velocidadKmh, valorSensor: valor });

      // Penalizar score local inmediatamente
      const penalizaciones: Record<TelemetryEventType, number[]> = {
        frenada_brusca:      [1.0, 2.5, 5.0],
        aceleracion_brusca:  [0.5, 1.5, 3.0],
        curva_pronunciada:   [0.5, 1.5, 3.0],
        exceso_velocidad:    [2.0, 4.0, 8.0],
        desvio_ruta:         [1.0, 2.0, 3.0],
        telefono_en_mano:    [3.0, 5.0, 8.0],
      };
      const pen = penalizaciones[tipo]?.[severidad - 1] ?? 0;
      penalizacionAcum.current += pen;
      setScoreLocal(Math.max(0, 100 - penalizacionAcum.current));
    };

    detectar('frenada_brusca',     magnitudFreno,  UMBRALES.frenada_brusca);
    detectar('aceleracion_brusca', magnitudAcel,   UMBRALES.aceleracion_brusca);
    detectar('curva_pronunciada',  magnitudCurva,  UMBRALES.curva_pronunciada);

    if (velocidadKmh > UMBRALES.exceso_velocidad_kmh.leve) {
      detectar('exceso_velocidad', velocidadKmh, {
        leve:     UMBRALES.exceso_velocidad_kmh.leve,
        moderado: UMBRALES.exceso_velocidad_kmh.moderado,
        severo:   UMBRALES.exceso_velocidad_kmh.severo,
      });
    }
  }, [activo]);

  // ---------------------------------------------------------------------------
  // Suscripción al acelerómetro (60 Hz)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!activo || !rideId) return;

    Accelerometer.setUpdateInterval(250); // 4 lecturas por segundo
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      accelActual.current = { x, y, z };
      detectarEvento(x, y, z);
    });

    return () => sub.remove();
  }, [activo, rideId, detectarEvento]);

  // ---------------------------------------------------------------------------
  // Captura de GPS cada segundo
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!activo || !rideId) return;

    const gpsInterval = setInterval(async () => {
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      }).catch(() => null);

      if (!loc) return;

      const { latitude: lat, longitude: lng, speed, heading } = loc.coords;
      const velocidadKmh = (speed ?? 0) * 3.6;
      const rumbo        = heading ?? 0;

      ubicActual.current = { lat, lng, velocidadKmh, rumbo };

      puntosBuffer.current.push({
        lat, lng, velocidadKmh, rumbo,
        acelerometroX: accelActual.current.x,
        acelerometroY: accelActual.current.y,
        acelerometroZ: accelActual.current.z,
        timestamp: new Date().toISOString(),
      });
    }, 1000);

    return () => clearInterval(gpsInterval);
  }, [activo, rideId]);

  // ---------------------------------------------------------------------------
  // Flush del buffer cada 60 segundos
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!activo || !rideId) return;

    const flushInterval = setInterval(async () => {
      const puntos  = puntosBuffer.current.splice(0);
      const eventos = eventosBuffer.current.splice(0);

      if (puntos.length === 0 && eventos.length === 0) return;

      try {
        await telemetryService.enviarBatch({ rideId, puntos, eventos });
      } catch {
        // Si falla el envío, re-agregar al buffer
        puntosBuffer.current.unshift(...puntos);
        eventosBuffer.current.unshift(...eventos);
      }
    }, 60000);

    return () => clearInterval(flushInterval);
  }, [activo, rideId]);

  // ---------------------------------------------------------------------------
  // Al completar el ride: enviar resumen
  // ---------------------------------------------------------------------------
  const enviarResumen = useCallback(async (datos: {
    distanciaKm: number;
    duracionMin: number;
  }) => {
    if (!rideId) return;

    const eventos = eventosBuffer.current;
    const conteo = (tipo: TelemetryEventType) =>
      eventos.filter((e) => e.tipo === tipo).length;

    await telemetryService.enviarResumen({
      rideId,
      frenadasBruscas:      conteo('frenada_brusca'),
      aceleracionesBruscas: conteo('aceleracion_brusca'),
      curvasPronunciadas:   conteo('curva_pronunciada'),
      excesosVelocidad:     conteo('exceso_velocidad'),
      desviosRuta:          conteo('desvio_ruta'),
      distanciaKm:          datos.distanciaKm,
      duracionMin:          datos.duracionMin,
    });
  }, [rideId]);

  return { scoreLocal, enviarResumen };
}

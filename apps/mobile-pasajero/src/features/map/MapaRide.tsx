// =============================================================================
// poolsar v0.1.0 — Pantalla Mapa con tracking GPS en vivo
// Usa Leaflet (OpenStreetMap) via WebView — sin API key de Google Maps.
// Conductor: envía su posición cada 5s a Supabase Realtime.
// Pasajero: ve la posición del conductor en tiempo real.
// =============================================================================
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator, Text } from 'react-native';
import { WebView }              from 'react-native-webview';
import * as Location            from 'expo-location';
import { createClient }         from '@supabase/supabase-js';
import { useAuthStore }         from '../../store/auth.store';
import { telemetryService }     from '../../services/api.service';
import type { UbicacionTiempoReal } from '@poolsar/types';

const SUPABASE_URL = process.env['EXPO_PUBLIC_SUPABASE_URL']!;
const SUPABASE_KEY = process.env['EXPO_PUBLIC_SUPABASE_ANON_KEY']!;

interface MapaRideProps {
  rideId:       string;
  conductorId?: string;  // Si soy pasajero, el ID del conductor a seguir
  origenLat:    number;
  origenLng:    number;
  destinoLat:   number;
  destinoLng:   number;
  rutaPolilinea?: string;
}

export function MapaRide({
  rideId, conductorId, origenLat, origenLng,
  destinoLat, destinoLng, rutaPolilinea,
}: MapaRideProps) {
  const webviewRef                    = useRef<WebView>(null);
  const [listo, setListo]             = useState(false);
  const [miUbicacion, setMiUbicacion] = useState<{ lat: number; lng: number } | null>(null);
  const { userRole, userId }          = useAuthStore();
  const supabase                      = createClient(SUPABASE_URL, SUPABASE_KEY);
  const intervalRef                   = useRef<ReturnType<typeof setInterval> | null>(null);

  // ---------------------------------------------------------------------------
  // Permisos GPS
  // ---------------------------------------------------------------------------
  useEffect(() => {
    Location.requestForegroundPermissionsAsync().then(({ status }) => {
      if (status !== 'granted') {
        console.warn('Permiso GPS denegado.');
      }
    });
  }, []);

  // ---------------------------------------------------------------------------
  // Si soy conductor: enviar mi posición cada 5s
  // ---------------------------------------------------------------------------
  const enviarUbicacion = useCallback(async () => {
    if (userRole !== 'conductor') return;

    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    const { latitude: lat, longitude: lng, speed } = loc.coords;
    setMiUbicacion({ lat, lng });

    // Actualizar mapa local
    enviarMensajeWebview('updateConductorMarker', { lat, lng });

    // Enviar a Supabase para que el pasajero lo vea
    await supabase.from('ubicaciones_tiempo_real').insert({
      ride_id:      rideId,
      conductor_id: userId,
      lat, lng,
      velocidad_kmh: speed ? speed * 3.6 : null,
    });

    // Telemetría en batch (se acumula y envía cada 60 puntos)
    // Manejado por el hook useTelemetria
  }, [rideId, userId, userRole]);

  useEffect(() => {
    if (userRole !== 'conductor') return;

    intervalRef.current = setInterval(enviarUbicacion, 5000);
    enviarUbicacion(); // Primera lectura inmediata

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [enviarUbicacion, userRole]);

  // ---------------------------------------------------------------------------
  // Si soy pasajero: suscribirme a la posición del conductor via Realtime
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (userRole !== 'pasajero' || !conductorId) return;

    const channel = supabase
      .channel(`ride-tracking-${rideId}`)
      .on(
        'postgres_changes',
        {
          event:  'INSERT',
          schema: 'public',
          table:  'ubicaciones_tiempo_real',
          filter: `ride_id=eq.${rideId}`,
        },
        (payload) => {
          const ub = payload.new as UbicacionTiempoReal;
          enviarMensajeWebview('updateConductorMarker', {
            lat:          ub.lat,
            lng:          ub.lng,
            velocidadKmh: ub.velocidadKmh,
          });
        },
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [rideId, conductorId, userRole]);

  // ---------------------------------------------------------------------------
  // Comunicación con el WebView de Leaflet
  // ---------------------------------------------------------------------------
  const enviarMensajeWebview = (tipo: string, payload: unknown) => {
    webviewRef.current?.injectJavaScript(
      `window.dispatchEvent(new CustomEvent('poolsar-map', { detail: ${JSON.stringify({ tipo, payload })} })); true;`
    );
  };

  // ---------------------------------------------------------------------------
  // HTML de Leaflet con OpenStreetMap
  // ---------------------------------------------------------------------------
  const mapHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body, #map { width: 100%; height: 100vh; }
  </style>
</head>
<body>
<div id="map"></div>
<script>
  const map = L.map('map', { zoomControl: false });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap',
    maxZoom: 19,
  }).addTo(map);

  // Íconos personalizados
  const iconConductor = L.divIcon({
    html: '<div style="width:36px;height:36px;background:#111827;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)">🚗</div>',
    className: '', iconSize: [36, 36], iconAnchor: [18, 18],
  });
  const iconOrigen = L.divIcon({
    html: '<div style="width:24px;height:24px;background:#22C55E;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>',
    className: '', iconSize: [24, 24], iconAnchor: [12, 12],
  });
  const iconDestino = L.divIcon({
    html: '<div style="width:24px;height:24px;background:#EF4444;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3)"></div>',
    className: '', iconSize: [24, 24], iconAnchor: [12, 12],
  });

  // Marcadores
  const markerOrigen  = L.marker([${origenLat}, ${origenLng}],  { icon: iconOrigen  }).addTo(map).bindPopup('Origen');
  const markerDestino = L.marker([${destinoLat}, ${destinoLng}], { icon: iconDestino }).addTo(map).bindPopup('Destino');
  let markerConductor = null;

  ${rutaPolilinea ? `
  // Dibujar ruta del ride
  const ruta = L.polyline(
    polylineToLatLngs('${rutaPolilinea}'),
    { color: '#111827', weight: 4, opacity: 0.8 }
  ).addTo(map);
  map.fitBounds(ruta.getBounds(), { padding: [40, 40] });
  ` : `
  map.fitBounds([[${origenLat}, ${origenLng}], [${destinoLat}, ${destinoLng}]], { padding: [40, 40] });
  `}

  // Escuchar eventos desde React Native
  window.addEventListener('poolsar-map', (e) => {
    const { tipo, payload } = e.detail;
    if (tipo === 'updateConductorMarker') {
      const latlng = [payload.lat, payload.lng];
      if (!markerConductor) {
        markerConductor = L.marker(latlng, { icon: iconConductor }).addTo(map);
      } else {
        markerConductor.setLatLng(latlng);
      }
    }
  });

  // Función para decodificar polyline (algoritmo de Google)
  function polylineToLatLngs(encoded) {
    const points = [];
    let index = 0, lat = 0, lng = 0;
    while (index < encoded.length) {
      let b, shift = 0, result = 0;
      do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      lat += (result & 1) !== 0 ? ~(result >> 1) : (result >> 1);
      shift = result = 0;
      do { b = encoded.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      lng += (result & 1) !== 0 ? ~(result >> 1) : (result >> 1);
      points.push([lat / 1e5, lng / 1e5]);
    }
    return points;
  }

  // Notificar que el mapa está listo
  window.ReactNativeWebView?.postMessage(JSON.stringify({ tipo: 'mapa_listo' }));
</script>
</body>
</html>`;

  return (
    <View style={styles.container}>
      {!listo && (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#111827" />
          <Text style={styles.loadingText}>Cargando mapa...</Text>
        </View>
      )}
      <WebView
        ref={webviewRef}
        source={{ html: mapHtml }}
        style={[styles.webview, !listo && styles.hidden]}
        onMessage={(event) => {
          const msg = JSON.parse(event.nativeEvent.data);
          if (msg.tipo === 'mapa_listo') setListo(true);
        }}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1 },
  webview:     { flex: 1 },
  hidden:      { opacity: 0 },
  loading: {
    position:    'absolute', inset: 0,
    alignItems:  'center', justifyContent: 'center',
    backgroundColor: '#F9FAFB', zIndex: 10,
  },
  loadingText: { marginTop: 12, color: '#6B7280', fontSize: 14 },
});

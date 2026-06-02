// @ts-nocheck
/* eslint-disable @typescript-eslint/no-require-imports */
// =============================================================================
// poolsar v0.2.2 — Mapa de ride con tracking GPS
// WebView + Leaflet (assets locales) + tiles de Maptiler (OSM-based, sin Google)
// =============================================================================
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import { WebView }       from 'react-native-webview';
import { Asset }         from 'expo-asset';
import * as FileSystem   from 'expo-file-system/legacy';
import * as Location     from 'expo-location';
import { createClient }  from '@supabase/supabase-js';
import { useAuthStore }  from '../../store/auth.store';
import { apiClient }     from '../../services/api.service';

const SUPABASE_URL  = process.env['EXPO_PUBLIC_SUPABASE_URL']!;
const SUPABASE_KEY  = process.env['EXPO_PUBLIC_SUPABASE_ANON_KEY']!;
const MAPTILER_KEY  = process.env['EXPO_PUBLIC_MAPTILER_KEY']!;

interface MapaRideProps {
  rideId:         string;
  conductorId?:   string;
  origenLat:      number;
  origenLng:      number;
  destinoLat:     number;
  destinoLng:     number;
  rutaPolilinea?: string;
}

export function MapaRide({
  rideId, conductorId, origenLat, origenLng, destinoLat, destinoLng,
}: MapaRideProps) {
  const webviewRef             = useRef<WebView>(null);
  const [listo,  setListo]     = useState(false);
  const [error,  setError]     = useState(false);
  const [mapHtml, setMapHtml]  = useState<string | null>(null);
  const { userRole, user }     = useAuthStore();
  const userId                 = user?.id ?? '';
  const timeoutRef             = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef            = useRef<ReturnType<typeof setInterval> | null>(null);

  const destLat = destinoLat || origenLat + 0.01;
  const destLng = destinoLng || origenLng + 0.01;

  // Cargar Leaflet desde assets locales
  useEffect(() => {
    async function cargarLeaflet() {
      try {
        const [jsAsset, cssAsset] = await Promise.all([
          Asset.fromModule(require('../../../assets/leaflet/leaflet.js.txt')).downloadAsync(),
          Asset.fromModule(require('../../../assets/leaflet/leaflet.css.txt')).downloadAsync(),
        ]);
        const [jsContent, cssContent] = await Promise.all([
          FileSystem.readAsStringAsync(jsAsset.localUri!),
          FileSystem.readAsStringAsync(cssAsset.localUri!),
        ]);
        setMapHtml(buildMapHtml(jsContent, cssContent, origenLat, origenLng, destLat, destLng, MAPTILER_KEY));
      } catch (err) {
        console.error('Error cargando Leaflet:', err);
        setError(true);
      }
    }
    cargarLeaflet();
  }, [origenLat, origenLng, destLat, destLng]);

  // Timeout 15s
  useEffect(() => {
    if (!mapHtml) return;
    timeoutRef.current = setTimeout(() => { if (!listo) setError(true); }, 15_000);
    return () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); };
  }, [mapHtml, listo]);

  useEffect(() => { Location.requestForegroundPermissionsAsync().catch(() => {}); }, []);

  const getSupabase = useCallback(async () => {
    const token = await apiClient.getAccessToken();
    return createClient(SUPABASE_URL, SUPABASE_KEY, {
      global: { headers: token ? { Authorization: `Bearer ${token}` } : {} },
    });
  }, []);

  const enviarUbicacion = useCallback(async () => {
    if (userRole !== 'conductor') return;
    try {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude: lat, longitude: lng, speed } = loc.coords;
      webviewRef.current?.injectJavaScript(
        `window.dispatchEvent(new CustomEvent('poolsar-map', { detail: ${JSON.stringify({ tipo: 'updateConductorMarker', payload: { lat, lng } })} })); true;`
      );
      const sb = await getSupabase();
      await sb.from('ubicaciones_tiempo_real').insert({
        ride_id: rideId, conductor_id: userId,
        lat, lng, velocidad_kmh: speed ? speed * 3.6 : null,
      });
    } catch { }
  }, [rideId, userId, userRole, getSupabase]);

  useEffect(() => {
    if (userRole !== 'conductor') return;
    intervalRef.current = setInterval(enviarUbicacion, 5000);
    enviarUbicacion();
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [enviarUbicacion, userRole]);

  useEffect(() => {
    if (userRole !== 'pasajero' || !conductorId) return;
    let ch: ReturnType<ReturnType<typeof createClient>['channel']>;
    getSupabase().then(sb => {
      ch = sb.channel(`ride-${rideId}`)
        .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'ubicaciones_tiempo_real', filter: `ride_id=eq.${rideId}` },
          (payload) => {
            const ub = payload.new as { lat: number; lng: number };
            webviewRef.current?.injectJavaScript(
              `window.dispatchEvent(new CustomEvent('poolsar-map', { detail: ${JSON.stringify({ tipo: 'updateConductorMarker', payload: { lat: ub.lat, lng: ub.lng } })} })); true;`
            );
          },
        ).subscribe();
    });
    return () => { getSupabase().then(sb => { if (ch) sb.removeChannel(ch); }); };
  }, [rideId, conductorId, userRole, getSupabase]);

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>No se pudo cargar el mapa.</Text>
        <Text style={styles.errorSub}>Verifica tu conexión a internet.</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => { setError(false); setListo(false); }}>
          <Text style={styles.retryText}>Reintentar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {(!listo || !mapHtml) && (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#111827" />
          <Text style={styles.loadingText}>Cargando mapa...</Text>
        </View>
      )}
      {mapHtml && (
        <WebView
          ref={webviewRef}
          source={{ html: mapHtml, baseUrl: 'https://app.local' }}
          style={[styles.webview, !listo && styles.hidden]}
          originWhitelist={['*']}
          allowsInlineMediaPlayback
          allowUniversalAccessFromFileURLs
          allowFileAccessFromFileURLs
          allowFileAccess
          mixedContentMode="always"
          javaScriptEnabled
          domStorageEnabled
          onLoadEnd={() => {
            webviewRef.current?.injectJavaScript(`
              (function() {
                if (window.ReactNativeWebView) {
                  window.ReactNativeWebView.postMessage(JSON.stringify({tipo:'mapa_listo'}));
                } else {
                  var t = setInterval(function() {
                    if (window.ReactNativeWebView) {
                      clearInterval(t);
                      window.ReactNativeWebView.postMessage(JSON.stringify({tipo:'mapa_listo'}));
                    }
                  }, 100);
                }
              })();
              true;
            `);
          }}
          onMessage={(e) => {
            const msg = JSON.parse(e.nativeEvent.data);
            if (msg.tipo === 'mapa_listo') {
              setListo(true);
              if (timeoutRef.current) clearTimeout(timeoutRef.current);
            }
          }}
          onError={() => setError(true)}
        />
      )}
    </View>
  );
}

function buildMapHtml(js: string, css: string, oLat: number, oLng: number, dLat: number, dLng: number, key: string) {
  const tileUrl = `https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}.png?key=${key}`;
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>${css}*{margin:0;padding:0;box-sizing:border-box}html,body,#map{width:100%;height:100vh}</style>
</head><body><div id="map"></div>
<script>${js}</script>
<script>
const map=L.map('map',{zoomControl:true});
L.tileLayer('${tileUrl}',{
  attribution:'© MapTiler © OSM',
  maxZoom:19,
  crossOrigin:true
}).addTo(map);
const iC=L.divIcon({html:'<div style="width:36px;height:36px;background:#111827;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,.3)">🚗</div>',className:'',iconSize:[36,36],iconAnchor:[18,18]});
const iO=L.divIcon({html:'<div style="width:20px;height:20px;background:#22C55E;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>',className:'',iconSize:[20,20],iconAnchor:[10,10]});
const iD=L.divIcon({html:'<div style="width:20px;height:20px;background:#EF4444;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,.3)"></div>',className:'',iconSize:[20,20],iconAnchor:[10,10]});
L.marker([${oLat},${oLng}],{icon:iO}).addTo(map).bindPopup('Origen');
L.marker([${dLat},${dLng}],{icon:iD}).addTo(map).bindPopup('Destino');
let mC=null;
map.fitBounds([[${oLat},${oLng}],[${dLat},${dLng}]],{padding:[40,40]});
window.addEventListener('poolsar-map',e=>{
  const{tipo,payload}=e.detail;
  if(tipo==='updateConductorMarker'){
    const ll=[payload.lat,payload.lng];
    if(!mC)mC=L.marker(ll,{icon:iC}).addTo(map);
    else mC.setLatLng(ll);
    map.panTo(ll);
  }
});
</script></body></html>`;
}

const styles = StyleSheet.create({
  container:      { flex: 1 },
  webview:        { flex: 1 },
  hidden:         { opacity: 0, height: 0 },
  loading:        { position:'absolute',top:0,left:0,right:0,bottom:0,alignItems:'center',justifyContent:'center',backgroundColor:'#F9FAFB',zIndex:10 },
  loadingText:    { marginTop:12,color:'#6B7280',fontSize:14 },
  errorContainer: { flex:1,alignItems:'center',justifyContent:'center',padding:24 },
  errorText:      { fontSize:16,fontWeight:'600',color:'#374151',textAlign:'center' },
  errorSub:       { fontSize:14,color:'#9CA3AF',marginTop:8,textAlign:'center' },
  retryBtn:       { marginTop:20,backgroundColor:'#111827',borderRadius:10,paddingHorizontal:24,paddingVertical:12 },
  retryText:      { color:'#fff',fontWeight:'600' },
});
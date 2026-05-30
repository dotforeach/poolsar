// =============================================================================
// poolsar v0.2.2 — App Pasajero: Buscar y Solicitar Rides
// Cambios respecto a v0.1:
//   - Destino ya no es hardcodeado (+0.05°) — usa Nominatim para geocodificar
//   - Autocompletado de destino igual que en CrearRideScreen del conductor
//   - Radio de búsqueda configurable
// =============================================================================
import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, TextInput, ActivityIndicator, Alert,
} from 'react-native';
import * as Location        from 'expo-location';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router }           from 'expo-router';
import { ridesService }     from '../../services/api.service';
import type { Ride }        from '@poolsar/types';

interface NominatimResult {
  display_name: string;
  lat:          string;
  lon:          string;
}

async function buscarLugar(texto: string): Promise<NominatimResult[]> {
  if (texto.length < 3) return [];
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(texto)}&format=json&countrycodes=pa&limit=5`;
  const res  = await fetch(url, {
    headers: { 'User-Agent': 'poolsar-app/0.2.2 (pasajero)' },
  });
  return res.json();
}

export default function BuscarRidesScreen() {
  const queryClient              = useQueryClient();
  const [params, setParams]      = useState<Record<string, number> | null>(null);
  const [origenCoords, setOrigenCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [destinoTexto,    setDestinoTexto]    = useState('');
  const [destinoCoords,   setDestinoCoords]   = useState<{ lat: number; lng: number } | null>(null);
  const [sugerencias,     setSugerencias]     = useState<NominatimResult[]>([]);
  const [buscandoDestino, setBuscandoDestino] = useState(false);
  const [radio,           setRadio]           = useState(5);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { data: rides, isLoading } = useQuery({
    queryKey: ['rides', 'buscar', params],
    queryFn:  () => ridesService.buscar(params as Record<string, unknown>),
    enabled:  !!params,
  });

  // Obtener ubicación actual
  const obtenerUbicacion = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Se necesita acceso a la ubicación.');
      return null;
    }
    const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { lat: loc.coords.latitude, lng: loc.coords.longitude };
  }, []);

  // Búsqueda de destino con Nominatim
  const onDestinoChange = (texto: string) => {
    setDestinoTexto(texto);
    setDestinoCoords(null);
    setSugerencias([]);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (texto.length < 3) return;
    debounceRef.current = setTimeout(async () => {
      setBuscandoDestino(true);
      try {
        const resultados = await buscarLugar(texto);
        setSugerencias(resultados);
      } catch { }
      finally { setBuscandoDestino(false); }
    }, 500);
  };

  const seleccionarDestino = (lugar: NominatimResult) => {
    setDestinoTexto(lugar.display_name.split(',')[0]!);
    setDestinoCoords({ lat: parseFloat(lugar.lat), lng: parseFloat(lugar.lon) });
    setSugerencias([]);
  };

  const buscar = useCallback(async () => {
    const origen = await obtenerUbicacion();
    if (!origen) return;
    setOrigenCoords(origen);

    if (!destinoCoords) {
      Alert.alert('Destino requerido', 'Selecciona un destino de la lista.');
      return;
    }

    setParams({
      origenLat:  origen.lat,
      origenLng:  origen.lng,
      destinoLat: destinoCoords.lat,
      destinoLng: destinoCoords.lng,
      radiusKm:   radio,
    });
  }, [obtenerUbicacion, destinoCoords, radio]);

  const { mutate: solicitar, isPending: solicitando } = useMutation({
    mutationFn: ({ rideId }: { rideId: string }) =>
      ridesService.solicitar(rideId, { asientos: 1 }),
    onSuccess: () => {
      Alert.alert('Solicitud enviada', 'El conductor recibirá tu solicitud.');
      queryClient.invalidateQueries({ queryKey: ['rides'] });
    },
    onError: (err: Error) => Alert.alert('Error', err.message),
  });

  const RideCard = ({ item }: { item: Ride & Record<string, unknown> }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/rides/${item.id}`)}
      activeOpacity={0.85}
    >
      <View style={styles.cardHeader}>
        <TouchableOpacity onPress={() => router.push(`/conductor/${String(item['conductor_id'])}`)}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {String((item['users'] as Record<string, string>)?.['full_name'] ?? '?').charAt(0)}
            </Text>
          </View>
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.conductorNombre}>
            {String((item['users'] as Record<string, string>)?.['full_name'] ?? '—')}
          </Text>
          <Text style={styles.rating}>
            ★ {Number((item['conductores'] as Record<string, number>)?.['rating_promedio'] ?? 0).toFixed(1)}
          </Text>
        </View>
        <View style={styles.distanciaBadge}>
          <Text style={styles.distanciaText}>{Number(item['distanciaKm'] ?? 0).toFixed(1)} km</Text>
        </View>
      </View>

      <View style={styles.ruta}>
        <View style={styles.rutaPunto}>
          <View style={[styles.dot, { backgroundColor: '#22C55E' }]} />
          <Text style={styles.rutaTexto} numberOfLines={1}>{String(item['origen_nombre'] ?? '—')}</Text>
        </View>
        <View style={styles.rutaLinea} />
        <View style={styles.rutaPunto}>
          <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
          <Text style={styles.rutaTexto} numberOfLines={1}>{String(item['destino_nombre'] ?? '—')}</Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.metaItem}>
          🕐 {new Date(String(item['hora_salida'])).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
        </Text>
        <Text style={styles.metaItem}>💺 {Number(item['asientos_disponibles'])} asientos</Text>
        {Number(item['precio_sugerido']) > 0
          ? <Text style={styles.precio}>${Number(item['precio_sugerido']).toFixed(2)}</Text>
          : <Text style={styles.gratis}>Gratis</Text>
        }
        <TouchableOpacity
          style={[styles.btnSolicitar, solicitando && styles.btnDisabled]}
          onPress={() => solicitar({ rideId: String(item.id) })}
          disabled={solicitando}
        >
          <Text style={styles.btnSolicitarText}>Solicitar</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.searchBar}>
        {/* Destino con Nominatim */}
        <View style={{ position: 'relative', zIndex: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextInput
              style={[styles.input, { flex: 1, marginBottom: 0 }]}
              placeholder="¿A dónde vas? (ej: Albrook, El Dorado...)"
              placeholderTextColor="#9CA3AF"
              value={destinoTexto}
              onChangeText={onDestinoChange}
              autoCorrect={false}
            />
            {buscandoDestino && (
              <ActivityIndicator size="small" color="#6B7280" style={{ marginLeft: 8 }} />
            )}
          </View>

          {sugerencias.length > 0 && (
            <View style={styles.sugerenciasContainer}>
              {sugerencias.map((s, i) => (
                <TouchableOpacity
                  key={i}
                  style={[styles.sugerencia, i < sugerencias.length - 1 && { borderBottomWidth: 1, borderBottomColor: '#F3F4F6' }]}
                  onPress={() => seleccionarDestino(s)}
                >
                  <Text style={styles.sugerenciaNombre} numberOfLines={1}>
                    {s.display_name.split(',')[0]}
                  </Text>
                  <Text style={styles.sugerenciaDireccion} numberOfLines={1}>
                    {s.display_name.split(',').slice(1, 3).join(',')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {destinoCoords && (
            <Text style={{ fontSize: 11, color: '#059669', marginTop: 4 }}>
              ✓ Destino seleccionado
            </Text>
          )}
        </View>

        <TouchableOpacity
          style={[styles.btnBuscar, { marginTop: 10 }]}
          onPress={buscar}
          disabled={isLoading || !destinoCoords}
        >
          {isLoading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.btnBuscarText}>📍 Buscar rides cerca de mí</Text>
          }
        </TouchableOpacity>
      </View>

      <FlatList
        data={(rides as (Ride & Record<string, unknown>)[]) ?? []}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => <RideCard item={item} />}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListEmptyComponent={
          params ? (
            <View style={styles.center}>
              <Text style={styles.emptyText}>No hay rides disponibles cerca.</Text>
              <Text style={styles.emptySubtext}>Intenta aumentar el radio de búsqueda.</Text>
            </View>
          ) : (
            <View style={styles.center}>
              <Text style={styles.emptyText}>Ingresa tu destino y busca rides.</Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:            { flex: 1, backgroundColor: '#F9FAFB' },
  searchBar:            { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  input:                { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, padding: 12, fontSize: 15, color: '#111827', backgroundColor: '#F9FAFB', marginBottom: 8 },
  sugerenciasContainer: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, marginTop: 4, overflow: 'hidden' },
  sugerencia:           { padding: 12 },
  sugerenciaNombre:     { fontSize: 14, fontWeight: '600', color: '#111827' },
  sugerenciaDireccion:  { fontSize: 12, color: '#6B7280', marginTop: 2 },
  btnBuscar:            { backgroundColor: '#111827', borderRadius: 10, padding: 14, alignItems: 'center' },
  btnBuscarText:        { color: '#fff', fontSize: 15, fontWeight: '600' },
  listContent:          { padding: 16 },
  card:                 { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  cardHeader:           { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  avatar:               { width: 40, height: 40, borderRadius: 20, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  avatarText:           { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  conductorNombre:      { fontSize: 15, fontWeight: '600', color: '#111827' },
  rating:               { fontSize: 13, color: '#F59E0B' },
  distanciaBadge:       { backgroundColor: '#F3F4F6', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  distanciaText:        { fontSize: 13, fontWeight: '600', color: '#374151' },
  ruta:                 { marginBottom: 12 },
  rutaPunto:            { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  dot:                  { width: 10, height: 10, borderRadius: 5 },
  rutaTexto:            { flex: 1, fontSize: 14, color: '#374151' },
  rutaLinea:            { width: 1, height: 8, backgroundColor: '#D1D5DB', marginLeft: 4.5, marginVertical: 2 },
  cardFooter:           { gap: 8 },
  metaItem:             { fontSize: 13, color: '#6B7280' },
  precio:               { fontSize: 14, fontWeight: '700', color: '#059669' },
  gratis:               { fontSize: 13, fontWeight: '600', color: '#059669', backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start' },
  btnSolicitar:         { backgroundColor: '#111827', borderRadius: 8, padding: 12, alignItems: 'center', marginTop: 4 },
  btnSolicitarText:     { color: '#fff', fontSize: 14, fontWeight: '600' },
  btnDisabled:          { opacity: 0.5 },
  center:               { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyText:            { fontSize: 16, fontWeight: '600', color: '#374151', textAlign: 'center' },
  emptySubtext:         { fontSize: 14, color: '#9CA3AF', marginTop: 8, textAlign: 'center' },
});
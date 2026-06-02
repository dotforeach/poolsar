// @ts-nocheck
// =============================================================================
// poolsar v0.1.0 — Pantalla: Buscar y Solicitar Rides (Pasajero)
// =============================================================================
import React, { useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, TextInput, ActivityIndicator, Alert,
} from 'react-native';
import * as Location        from 'expo-location';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router }           from 'expo-router';
import { ridesService }     from '../../services/api.service';
import type { Ride }        from '@poolsar/types';

export default function BuscarRidesScreen() {
  const queryClient              = useQueryClient();
  const [buscando, setBuscando]  = useState(false);
  const [params, setParams]      = useState<Record<string, number> | null>(null);

  // ---------------------------------------------------------------------------
  // Buscar rides por ubicación actual
  // ---------------------------------------------------------------------------
  const { data: rides, isLoading } = useQuery({
    queryKey: ['rides', 'buscar', params],
    queryFn:  () => ridesService.buscar(params as Record<string, unknown>),
    enabled:  !!params,
  });

  const buscarCercanos = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Se necesita acceso a la ubicación.');
      return;
    }

    setBuscando(true);
    try {
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      // Para la demo, el destino es un radio de 10km
      setParams({
        origenLat: loc.coords.latitude,
        origenLng: loc.coords.longitude,
        destinoLat: loc.coords.latitude + 0.05,
        destinoLng: loc.coords.longitude + 0.05,
        radiusKm: 5,
      });
    } finally {
      setBuscando(false);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Solicitar un ride
  // ---------------------------------------------------------------------------
  const { mutate: solicitar, isPending: solicitando } = useMutation({
    mutationFn: ({ rideId }: { rideId: string }) =>
      ridesService.solicitar(rideId, { asientos: 1 }),
    onSuccess: () => {
      Alert.alert('Solicitud enviada', 'El conductor recibirá tu solicitud.');
      queryClient.invalidateQueries({ queryKey: ['rides'] });
    },
    onError: (err: Error) => Alert.alert('Error', err.message),
  });

  // ---------------------------------------------------------------------------
  // Tarjeta de ride
  // ---------------------------------------------------------------------------
  const RideCard = ({ item }: { item: Ride & Record<string, unknown> }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/rides/${item.id}`)}
      activeOpacity={0.85}
    >
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={styles.conductorInfo}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {String(item['conductor_nombre'] ?? '?').charAt(0)}
            </Text>
          </View>
          <View>
            <Text style={styles.conductorNombre}>{String(item['conductor_nombre'] ?? '')}</Text>
            <View style={styles.ratingRow}>
              <Text style={styles.star}>★</Text>
              <Text style={styles.rating}>{Number(item['conductor_rating'] ?? 0).toFixed(1)}</Text>
              <Text style={styles.score}> · Score {Number(item['conductor_score'] ?? 0).toFixed(0)}</Text>
            </View>
          </View>
        </View>
        <View style={styles.distanciaBadge}>
          <Text style={styles.distanciaText}>
            {(Number(item['distancia_origen_m'] ?? 0) / 1000).toFixed(1)} km
          </Text>
        </View>
      </View>

      {/* Ruta */}
      <View style={styles.ruta}>
        <View style={styles.rutaPunto}>
          <View style={[styles.dot, { backgroundColor: '#22C55E' }]} />
          <Text style={styles.rutaTexto} numberOfLines={1}>{item.origenNombre}</Text>
        </View>
        <View style={styles.rutaLinea} />
        <View style={styles.rutaPunto}>
          <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
          <Text style={styles.rutaTexto} numberOfLines={1}>{item.destinoNombre}</Text>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.cardFooter}>
        <View style={styles.metaRow}>
          <Text style={styles.metaItem}>
            🚗 {String(item['vehiculo_color'] ?? '')} {String(item['vehiculo_marca'] ?? '')} · {String(item['vehiculo_placa'] ?? '')}
          </Text>
        </View>
        <View style={styles.metaRow}>
          <Text style={styles.metaItem}>
            💺 {item.asientosDisponibles - item.asientosOcupados} disponibles
          </Text>
          <Text style={styles.metaItem}>
            🕐 {new Date(item.horaSalida).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
          </Text>
          {item.precioSugerido ? (
            <Text style={styles.precio}>${item.precioSugerido}</Text>
          ) : (
            <Text style={styles.gratis}>Gratis</Text>
          )}
        </View>

        <TouchableOpacity
          style={[styles.btnSolicitar, solicitando && styles.btnDisabled]}
          onPress={() => solicitar({ rideId: item.id })}
          disabled={solicitando}
          activeOpacity={0.85}
        >
          <Text style={styles.btnSolicitarText}>Solicitar ride</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Barra de búsqueda */}
      <View style={styles.searchBar}>
        <TouchableOpacity
          style={styles.btnBuscar}
          onPress={buscarCercanos}
          disabled={buscando || isLoading}
        >
          {buscando
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.btnBuscarText}>📍 Buscar rides cerca de mí</Text>
          }
        </TouchableOpacity>
      </View>

      {/* Lista */}
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#111827" />
          <Text style={styles.loadingText}>Buscando rides...</Text>
        </View>
      ) : (
        <FlatList
          data={(rides as Ride[]) ?? []}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <RideCard item={item as Ride & Record<string, unknown>} />}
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
                <Text style={styles.emptyText}>Presiona el botón para buscar rides cerca.</Text>
              </View>
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#F9FAFB' },
  searchBar:       { padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  btnBuscar: {
    backgroundColor: '#111827', borderRadius: 10,
    padding: 14, alignItems: 'center',
  },
  btnBuscarText:   { color: '#fff', fontSize: 15, fontWeight: '600' },
  listContent:     { padding: 16 },
  card: {
    backgroundColor: '#fff', borderRadius: 14,
    padding: 16, borderWidth: 1, borderColor: '#E5E7EB',
  },
  cardHeader:      { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  conductorInfo:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center',
  },
  avatarText:      { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  conductorNombre: { fontSize: 15, fontWeight: '600', color: '#111827' },
  ratingRow:       { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  star:            { color: '#F59E0B', fontSize: 13 },
  rating:          { fontSize: 13, fontWeight: '600', color: '#374151', marginLeft: 2 },
  score:           { fontSize: 12, color: '#9CA3AF' },
  distanciaBadge:  { backgroundColor: '#F3F4F6', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  distanciaText:   { fontSize: 13, fontWeight: '600', color: '#374151' },
  ruta:            { marginBottom: 12 },
  rutaPunto:       { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  dot:             { width: 10, height: 10, borderRadius: 5 },
  rutaTexto:       { flex: 1, fontSize: 14, color: '#374151' },
  rutaLinea:       { width: 1, height: 8, backgroundColor: '#D1D5DB', marginLeft: 4.5, marginVertical: 2 },
  cardFooter:      { gap: 8 },
  metaRow:         { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metaItem:        { fontSize: 13, color: '#6B7280' },
  precio:          { fontSize: 14, fontWeight: '700', color: '#059669' },
  gratis:          { fontSize: 13, fontWeight: '600', color: '#059669', backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  btnSolicitar: {
    backgroundColor: '#111827', borderRadius: 8,
    padding: 12, alignItems: 'center', marginTop: 4,
  },
  btnSolicitarText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  btnDisabled:      { opacity: 0.5 },
  center:           { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  loadingText:      { marginTop: 12, color: '#6B7280' },
  emptyText:        { fontSize: 16, fontWeight: '600', color: '#374151', textAlign: 'center' },
  emptySubtext:     { fontSize: 14, color: '#9CA3AF', marginTop: 8, textAlign: 'center' },
});

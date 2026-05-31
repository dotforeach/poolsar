// =============================================================================
// poolsar v0.2.2 — App Pasajero: Mis Viajes
// Rides activos y recientes del pasajero
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useQuery }     from '@tanstack/react-query';
import { router }       from 'expo-router';
import { apiClient }    from '../../services/api.service';
import type { Ride }    from '@poolsar/types';

type Filtro = 'activos' | 'todos';

const ESTADO_CONFIG: Record<string, { label: string; color: string; bg: string; emoji: string }> = {
  publicado:          { label: 'Confirmado',  color: '#92400E', bg: '#FEF3C7', emoji: '✓' },
  en_camino_pasajero: { label: 'En camino',   color: '#1D4ED8', bg: '#DBEAFE', emoji: '🚗' },
  en_curso:           { label: 'En curso',    color: '#065F46', bg: '#D1FAE5', emoji: '▶️' },
  completado:         { label: 'Completado',  color: '#374151', bg: '#F3F4F6', emoji: '✅' },
  cancelado_conductor:{ label: 'Cancelado',   color: '#991B1B', bg: '#FEE2E2', emoji: '✕' },
  cancelado_pasajero: { label: 'Cancelado',   color: '#991B1B', bg: '#FEE2E2', emoji: '✕' },
};

function RideCard({ ride }: { ride: Ride }) {
  const cfg   = ESTADO_CONFIG[ride.estado] ?? { label: ride.estado, color: '#6B7280', bg: '#F3F4F6', emoji: '•' };
  const fecha = new Date(ride.horaSalida);
  const esHoy = new Date().toDateString() === fecha.toDateString();

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/rides/${ride.id}`)}
      activeOpacity={0.85}
    >
      <View style={styles.cardHeader}>
        <View style={styles.fechaContainer}>
          <Text style={styles.fechaDia}>{esHoy ? 'Hoy' : fecha.toLocaleDateString('es', { day: '2-digit', month: 'short' })}</Text>
          <Text style={styles.fechaHora}>{fecha.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</Text>
        </View>
        <View style={[styles.estadoBadge, { backgroundColor: cfg.bg }]}>
          <Text style={[styles.estadoTexto, { color: cfg.color }]}>{cfg.emoji} {cfg.label}</Text>
        </View>
      </View>

      <View style={styles.ruta}>
        <View style={styles.rutaPunto}>
          <View style={[styles.dot, { backgroundColor: '#22C55E' }]} />
          <Text style={styles.rutaTexto} numberOfLines={1}>{ride.origenNombre}</Text>
        </View>
        <View style={styles.rutaLinea} />
        <View style={styles.rutaPunto}>
          <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
          <Text style={styles.rutaTexto} numberOfLines={1}>{ride.destinoNombre}</Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <Text style={styles.footerItem}>💺 {ride.asientosDisponibles} asientos</Text>
        {Number(ride.precioSugerido) > 0
          ? <Text style={styles.precio}>${Number(ride.precioSugerido).toFixed(2)}</Text>
          : <Text style={styles.gratis}>Gratis</Text>
        }
        <Text style={styles.verDetalle}>Ver →</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function MisViajesScreen() {
  const [filtro, setFiltro] = useState<Filtro>('activos');

  const { data: rides, isLoading, refetch, isFetching } = useQuery<Ride[]>({
    queryKey: ['pasajero', 'mis-viajes', filtro],
    queryFn:  () => apiClient.get<Ride[]>(`/rides/pasajero/mis-viajes?filtro=${filtro}`),
    refetchInterval: 30_000,
  });

  const ridesOrdenados = (rides ?? []).sort(
    (a, b) => new Date(b.horaSalida).getTime() - new Date(a.horaSalida).getTime()
  );

  return (
    <View style={styles.container}>
      {/* Filtros */}
      <View style={styles.filtros}>
        {(['activos', 'todos'] as Filtro[]).map((f) => (
          <TouchableOpacity
            key={f}
            onPress={() => setFiltro(f)}
            style={[styles.filtroBtn, filtro === f && styles.filtroBtnActivo]}
          >
            <Text style={[styles.filtroBtnText, filtro === f && styles.filtroBtnTextActivo]}>
              {f === 'activos' ? '🔴 Activos' : '📋 Todos'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ flex: 1, marginTop: 40 }} color="#111827" />
      ) : (
        <FlatList
          data={ridesOrdenados}
          keyExtractor={(r) => r.id}
          contentContainerStyle={styles.lista}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          refreshControl={<RefreshControl refreshing={isFetching} onRefresh={refetch} />}
          renderItem={({ item }) => <RideCard ride={item} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>🗺️</Text>
              <Text style={styles.emptyTitulo}>
                {filtro === 'activos' ? 'Sin viajes activos' : 'Sin viajes todavía'}
              </Text>
              <Text style={styles.emptySub}>
                {filtro === 'activos' ? 'Busca un ride para empezar' : 'Tus viajes aparecerán aquí'}
              </Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={() => router.push('/(tabs)/buscar')}
              >
                <Text style={styles.emptyBtnText}>Buscar rides</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#F9FAFB' },
  filtros:            { flexDirection: 'row', gap: 8, padding: 16, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  filtroBtn:          { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center', backgroundColor: '#F3F4F6' },
  filtroBtnActivo:    { backgroundColor: '#111827' },
  filtroBtnText:      { fontSize: 14, fontWeight: '600', color: '#6B7280' },
  filtroBtnTextActivo:{ color: '#fff' },
  lista:              { padding: 16, paddingBottom: 40 },
  card:               { backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E5E7EB' },
  cardHeader:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  fechaContainer:     { gap: 2 },
  fechaDia:           { fontSize: 14, fontWeight: '700', color: '#111827' },
  fechaHora:          { fontSize: 12, color: '#6B7280' },
  estadoBadge:        { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  estadoTexto:        { fontSize: 12, fontWeight: '600' },
  ruta:               { marginBottom: 12 },
  rutaPunto:          { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 3 },
  dot:                { width: 10, height: 10, borderRadius: 5 },
  rutaTexto:          { flex: 1, fontSize: 14, color: '#374151' },
  rutaLinea:          { width: 1, height: 8, backgroundColor: '#D1D5DB', marginLeft: 4.5, marginVertical: 2 },
  cardFooter:         { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footerItem:         { fontSize: 13, color: '#6B7280' },
  precio:             { fontSize: 14, fontWeight: '700', color: '#059669' },
  gratis:             { fontSize: 12, fontWeight: '600', color: '#059669', backgroundColor: '#ECFDF5', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  verDetalle:         { marginLeft: 'auto', fontSize: 13, color: '#6B7280' },
  empty:              { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  emptyEmoji:         { fontSize: 48, marginBottom: 16 },
  emptyTitulo:        { fontSize: 18, fontWeight: '700', color: '#111827', textAlign: 'center' },
  emptySub:           { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 8 },
  emptyBtn:           { marginTop: 24, backgroundColor: '#111827', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  emptyBtnText:       { color: '#fff', fontWeight: '600', fontSize: 15 },
});
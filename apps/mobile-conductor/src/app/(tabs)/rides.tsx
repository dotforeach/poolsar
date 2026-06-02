// @ts-nocheck
// apps/mobile-conductor/src/app/(tabs)/rides.tsx
// Lista de rides del conductor con estado en tiempo real
import { FlatList, View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery }   from '@tanstack/react-query';
import { router }     from 'expo-router';
import { ridesService } from '../../services/api.service';
import type { Ride }  from '@poolsar/types';

const ESTADO_COLOR: Record<string, string> = {
  publicado:          '#F59E0B',
  en_camino_pasajero: '#3B82F6',
  en_curso:           '#10B981',
  completado:         '#6B7280',
  cancelado_conductor:'#EF4444',
  cancelado_pasajero: '#EF4444',
};

export default function MisRidesScreen() {
  const { data: rides, isLoading, refetch } = useQuery<Ride[]>({
    queryKey: ['rides', 'mis-rides'],
    queryFn:  () => ridesService.misRides() as Promise<Ride[]>,
    refetchInterval: 30_000,
  });

  if (isLoading) return <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />;

  return (
    <FlatList
      data={rides ?? []}
      keyExtractor={(r) => r.id}
      onRefresh={refetch}
      refreshing={isLoading}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      ListEmptyComponent={
        <View style={s.empty}>
          <Text style={s.emptyTitle}>Sin rides todavía</Text>
          <Text style={s.emptySub}>Crea tu primer ride desde la pestaña ➕</Text>
        </View>
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={s.card}
          onPress={() => router.push(`/rides/${item.id}`)}
          activeOpacity={0.85}
        >
          <View style={s.cardHeader}>
            <View style={[s.estadoDot, { backgroundColor: ESTADO_COLOR[item.estado] ?? '#6B7280' }]} />
            <Text style={s.estado}>{item.estado.replace(/_/g, ' ')}</Text>
            <Text style={s.hora}>
              {new Date(item.horaSalida).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
          <Text style={s.origen} numberOfLines={1}>📍 {item.origenNombre}</Text>
          <Text style={s.destino} numberOfLines={1}>🏁 {item.destinoNombre}</Text>
          <View style={s.cardFooter}>
            <Text style={s.asientos}>💺 {item.asientosOcupados}/{item.asientosDisponibles}</Text>
            {item.precioSugerido
              ? <Text style={s.precio}>${item.precioSugerido}</Text>
              : <Text style={s.gratis}>Gratis</Text>
            }
          </View>
        </TouchableOpacity>
      )}
    />
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 6 },
  estadoDot:  { width: 8, height: 8, borderRadius: 4 },
  estado:     { fontSize: 12, fontWeight: '600', color: '#374151', flex: 1, textTransform: 'capitalize' },
  hora:       { fontSize: 12, color: '#9CA3AF' },
  origen:     { fontSize: 14, color: '#374151', marginBottom: 4 },
  destino:    { fontSize: 14, color: '#374151', marginBottom: 10 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between' },
  asientos:   { fontSize: 13, color: '#6B7280' },
  precio:     { fontSize: 14, fontWeight: '700', color: '#059669' },
  gratis:     { fontSize: 13, color: '#059669', fontWeight: '600' },
  empty:      { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, marginTop: 60 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#374151', textAlign: 'center' },
  emptySub:   { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 8 },
});

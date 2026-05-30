import { FlatList, View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router }   from 'expo-router';
import { ridesService } from '../../services/api.service';
import type { Ride } from '@poolsar/types';
export default function MisRidesPasajeroScreen() {
  const { data: rides, isLoading, refetch } = useQuery<Ride[]>({
    queryKey: ['rides', 'mis-rides'],
    queryFn:  () => ridesService.misRides() as Promise<Ride[]>,
    refetchInterval: 30_000,
  });
  if (isLoading) return <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />;
  return (
    <FlatList data={rides ?? []} keyExtractor={(r) => r.id} onRefresh={refetch} refreshing={isLoading}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      ListEmptyComponent={<View style={s.empty}><Text style={s.emptyTitle}>Sin rides todavía</Text><Text style={s.emptySub}>Busca un ride en la pestaña 🔍</Text></View>}
      renderItem={({ item }) => (
        <TouchableOpacity style={s.card} onPress={() => router.push(`/rides/${item.id}`)} activeOpacity={0.85}>
          <Text style={s.origen} numberOfLines={1}>📍 {item.origenNombre}</Text>
          <Text style={s.destino} numberOfLines={1}>🏁 {item.destinoNombre}</Text>
          <View style={s.footer}>
            <Text style={s.hora}>{new Date(item.horaSalida).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' })}</Text>
            <Text style={[s.estado, { color: item.estado === 'en_curso' ? '#059669' : '#6B7280' }]}>{item.estado.replace(/_/g, ' ')}</Text>
          </View>
        </TouchableOpacity>
      )}
    />
  );
}
const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  origen: { fontSize: 14, color: '#374151', marginBottom: 4 },
  destino: { fontSize: 14, color: '#374151', marginBottom: 10 },
  footer: { flexDirection: 'row', justifyContent: 'space-between' },
  hora: { fontSize: 12, color: '#9CA3AF' },
  estado: { fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  empty: { flex: 1, alignItems: 'center', padding: 40, marginTop: 60 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#374151' },
  emptySub: { fontSize: 14, color: '#9CA3AF', marginTop: 8, textAlign: 'center' },
});

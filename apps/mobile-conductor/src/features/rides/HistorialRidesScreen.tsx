// @ts-nocheck
// =============================================================================
// poolsar v0.2.0 — Pantalla Historial de Rides con filtros
// Usada por conductor y pasajero. Diferencia: el conductor ve los rides que
// creó, el pasajero ve los rides en los que participó.
// apps/mobile-conductor/src/features/rides/HistorialRidesScreen.tsx
// (mismo componente para pasajero)
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { useQuery }   from '@tanstack/react-query';
import { router }     from 'expo-router';
import { apiClient }  from '../../services/api.service';
import { formatFecha, formatHora, formatUSD } from '@poolsar/utils';
import type { Ride }  from '@poolsar/types';

type EstadoFiltro = 'todos' | 'completado' | 'cancelado_conductor' | 'cancelado_pasajero';

const ESTADO_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  publicado:           { label: 'Publicado',    color: '#92400E', bg: '#FEF3C7' },
  en_camino_pasajero:  { label: 'En camino',    color: '#1D4ED8', bg: '#DBEAFE' },
  en_curso:            { label: 'En curso',     color: '#065F46', bg: '#D1FAE5' },
  completado:          { label: 'Completado',   color: '#374151', bg: '#F3F4F6' },
  cancelado_conductor: { label: 'Cancelado',    color: '#991B1B', bg: '#FEE2E2' },
  cancelado_pasajero:  { label: 'Cancelado',    color: '#991B1B', bg: '#FEE2E2' },
};

export default function HistorialRidesScreen() {
  const [filtro, setFiltro] = useState<EstadoFiltro>('todos');
  const [pagina, setPagina] = useState(0);
  const POR_PAG = 15;

  const { data: rides, isLoading, refetch, isFetching } = useQuery<Ride[]>({
    queryKey: ['rides', 'historial', filtro, pagina],
    queryFn:  () => {
      const params = new URLSearchParams({
        estado: filtro === 'todos' ? '' : filtro,
        offset: String(pagina * POR_PAG),
        limit:  String(POR_PAG),
      });
      return apiClient.get<Ride[]>(`/rides/mis-rides?${params.toString()}`);
    },
  });

  const filtros: { key: EstadoFiltro; label: string }[] = [
    { key: 'todos',              label: 'Todos'      },
    { key: 'completado',         label: 'Completados'},
    { key: 'cancelado_conductor',label: 'Cancelados' },
  ];

  return (
    <View style={s.container}>
      {/* Filtros */}
      <View style={s.filtrosBar}>
        {filtros.map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[s.filtroPill, filtro === f.key && s.filtroPillActivo]}
            onPress={() => { setFiltro(f.key); setPagina(0); }}
          >
            <Text style={[s.filtroText, filtro === f.key && s.filtroTextActivo]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />
      ) : (
        <FlatList
          data={rides ?? []}
          keyExtractor={(r) => r.id}
          onRefresh={refetch}
          refreshing={isFetching && !isLoading}
          contentContainerStyle={s.lista}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          ListEmptyComponent={
            <View style={s.vacio}>
              <Text style={s.vacioEmoji}>🏁</Text>
              <Text style={s.vacioTitulo}>Sin rides</Text>
              <Text style={s.vacioSub}>
                {filtro === 'todos'
                  ? 'Aún no tienes rides registrados.'
                  : `No tienes rides con estado "${filtros.find(f => f.key === filtro)?.label}".`}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const cfg = ESTADO_CONFIG[item.estado] ?? ESTADO_CONFIG.publicado!;
            return (
              <TouchableOpacity
                style={s.card}
                onPress={() => router.push(`/rides/${item.id}`)}
                activeOpacity={0.85}
              >
                {/* Estado + fecha */}
                <View style={s.cardTop}>
                  <View style={[s.estadoBadge, { backgroundColor: cfg.bg }]}>
                    <Text style={[s.estadoText, { color: cfg.color }]}>{cfg.label}</Text>
                  </View>
                  <Text style={s.fecha}>
                    {formatFecha(item.horaSalida)} · {formatHora(item.horaSalida)}
                  </Text>
                </View>

                {/* Ruta */}
                <View style={s.ruta}>
                  <View style={s.rutaFila}>
                    <View style={[s.dot, { backgroundColor: '#22C55E' }]} />
                    <Text style={s.rutaText} numberOfLines={1}>{item.origenNombre}</Text>
                  </View>
                  <View style={[s.dotLinea, { marginLeft: 4.5 }]} />
                  <View style={s.rutaFila}>
                    <View style={[s.dot, { backgroundColor: '#EF4444' }]} />
                    <Text style={s.rutaText} numberOfLines={1}>{item.destinoNombre}</Text>
                  </View>
                </View>

                {/* Footer */}
                <View style={s.cardFooter}>
                  <Text style={s.asientos}>
                    💺 {item.asientosOcupados}/{item.asientosDisponibles} pasajeros
                  </Text>
                  {item.estado === 'completado' && (
                    <Text style={s.completadoHint}>Toca para calificar →</Text>
                  )}
                  {item.precioSugerido != null && item.precioSugerido > 0 && (
                    <Text style={s.precio}>{formatUSD(item.precioSugerido)}</Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          }}

          // Paginación simple
          ListFooterComponent={
            (rides?.length ?? 0) === POR_PAG ? (
              <TouchableOpacity
                style={s.btnMas}
                onPress={() => setPagina((p) => p + 1)}
              >
                <Text style={s.btnMasText}>Ver más rides</Text>
              </TouchableOpacity>
            ) : null
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#F9FAFB' },
  filtrosBar: {
    flexDirection: 'row', gap: 8, padding: 12,
    backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  filtroPill: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB',
    backgroundColor: '#fff',
  },
  filtroPillActivo: { backgroundColor: '#111827', borderColor: '#111827' },
  filtroText:       { fontSize: 13, color: '#6B7280', fontWeight: '500' },
  filtroTextActivo: { color: '#fff' },
  lista:        { padding: 14, paddingBottom: 32 },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: '#E5E7EB', gap: 10,
  },
  cardTop:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  estadoBadge:  { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  estadoText:   { fontSize: 12, fontWeight: '600' },
  fecha:        { fontSize: 12, color: '#9CA3AF' },
  ruta:         { gap: 3 },
  rutaFila:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot:          { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  dotLinea:     { width: 1.5, height: 8, backgroundColor: '#D1D5DB', marginVertical: 2 },
  rutaText:     { flex: 1, fontSize: 14, color: '#374151' },
  cardFooter:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  asientos:     { fontSize: 12, color: '#6B7280' },
  completadoHint: { fontSize: 11, color: '#6366F1', fontStyle: 'italic' },
  precio:       { fontSize: 13, fontWeight: '700', color: '#059669' },
  vacio: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: 40, marginTop: 40,
  },
  vacioEmoji:   { fontSize: 48, marginBottom: 12 },
  vacioTitulo:  { fontSize: 18, fontWeight: '700', color: '#374151' },
  vacioSub:     { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 6 },
  btnMas: {
    margin: 16, backgroundColor: '#fff', borderRadius: 12,
    padding: 14, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB',
  },
  btnMasText:   { color: '#374151', fontSize: 14, fontWeight: '600' },
});

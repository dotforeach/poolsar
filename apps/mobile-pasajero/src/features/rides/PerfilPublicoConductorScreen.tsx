// =============================================================================
// poolsar v0.2.0 — App Pasajero: Perfil público del conductor
// Muestra rating, driving score, historial de calificaciones recibidas,
// rides completados y badge de verificación.
// apps/mobile-pasajero/src/features/rides/PerfilPublicoConductorScreen.tsx
// =============================================================================
import React from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  ActivityIndicator, FlatList,
} from 'react-native';
import { useQuery }          from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { apiClient }         from '../../services/api.service';
// import { colorDrivingScore, etiquetaDrivingScore } from '@poolsar/utils';

interface CalificacionRecibida {
  id:          string;
  puntuacion:  number;
  comentario:  string | null;
  created_at:  string;
  evaluador:   { full_name: string; avatar_url: string | null };
  ride:        { origen_nombre: string; destino_nombre: string };
}

interface PerfilConductor {
  id:                      string;
  full_name:               string;
  avatar_url:              string | null;
  conductores: {
    driving_score:          number;
    rating_promedio:        number;
    rating_total_votos:     number;
    rides_completados_total: number;
    antecedentes_verificados: boolean;
    licencia_verificada:    boolean;
  };
}

export default function PerfilPublicoConductorScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();

  const { data: perfil, isLoading: cargandoPerfil } = useQuery<PerfilConductor>({
    queryKey: ['perfil-publico', userId],
    queryFn:  () => apiClient.get<PerfilConductor>(`/users/perfil-publico/${userId}`),
    enabled:  !!userId,
  });

  const { data: calificaciones, isLoading: cargandoCals } = useQuery<CalificacionRecibida[]>({
    queryKey: ['calificaciones', userId],
    queryFn:  () => apiClient.get<CalificacionRecibida[]>(`/calificaciones/usuario/${userId}`),
    enabled:  !!userId,
  });

  if (cargandoPerfil) return <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />;
  if (!perfil) return (
    <View style={s.errorBox}>
      <Text style={s.errorText}>No se pudo cargar el perfil.</Text>
    </View>
  );

  const c = perfil.conductores;
  const scoreColor  = ((s: number) => s >= 85 ? '#059669' : s >= 70 ? '#D97706' : '#DC2626')(c.driving_score);
  const scoreLabel  = ((s: number) => s >= 90 ? 'Excelente' : s >= 80 ? 'Muy bueno' : s >= 70 ? 'Bueno' : 'Regular')(c.driving_score);

  // Distribución de estrellas
  const estrellasCont = [5, 4, 3, 2, 1].map((n) => ({
    estrella: n,
    count: (calificaciones ?? []).filter((q) => q.puntuacion === n).length,
  }));
  const totalCals = calificaciones?.length ?? 0;

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      {/* Header del conductor */}
      <View style={s.header}>
        <View style={s.avatarContainer}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{perfil.full_name.charAt(0)}</Text>
          </View>
          {c.antecedentes_verificados && (
            <View style={s.verificadoBadge}>
              <Text style={s.verificadoText}>✓</Text>
            </View>
          )}
        </View>
        <Text style={s.nombre}>{perfil.full_name}</Text>

        {/* Badges de verificación */}
        <View style={s.badgesRow}>
          {c.antecedentes_verificados && (
            <View style={s.badge}>
              <Text style={s.badgeText}>🛡️ Antecedentes verificados</Text>
            </View>
          )}
          {c.licencia_verificada && (
            <View style={s.badge}>
              <Text style={s.badgeText}>📋 Licencia verificada</Text>
            </View>
          )}
        </View>
      </View>

      {/* Estadísticas principales */}
      <View style={s.statsGrid}>
        <StatBox
          label="Rating"
          valor={`★ ${c.rating_promedio.toFixed(1)}`}
          sub={`${c.rating_total_votos} valoraciones`}
          color="#F59E0B"
        />
        <StatBox
          label="Score manejo"
          valor={c.driving_score.toFixed(0)}
          sub={scoreLabel}
          color={scoreColor}
        />
        <StatBox
          label="Rides"
          valor={c.rides_completados_total.toString()}
          sub="completados"
          color="#6366F1"
        />
      </View>

      {/* Barra de distribución de estrellas */}
      {totalCals > 0 && (
        <View style={s.seccion}>
          <Text style={s.seccionTitulo}>Distribución de calificaciones</Text>
          <View style={s.distribucionContainer}>
            {estrellasCont.map(({ estrella, count }) => {
              const pct = totalCals > 0 ? (count / totalCals) * 100 : 0;
              return (
                <View key={estrella} style={s.distribucionFila}>
                  <Text style={s.distribucionEstrella}>{estrella}★</Text>
                  <View style={s.distribucionBarra}>
                    <View style={[s.distribucionRelleno, { width: `${pct}%` }]} />
                  </View>
                  <Text style={s.distribucionCount}>{count}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Últimas calificaciones */}
      <View style={s.seccion}>
        <Text style={s.seccionTitulo}>
          Últimas opiniones {totalCals > 0 ? `(${totalCals})` : ''}
        </Text>
        {cargandoCals ? (
          <ActivityIndicator style={{ marginTop: 12 }} />
        ) : totalCals === 0 ? (
          <Text style={s.sinCals}>Aún no tiene calificaciones.</Text>
        ) : (
          (calificaciones ?? []).map((cal) => (
            <View key={cal.id} style={s.calCard}>
              <View style={s.calHeader}>
                <View style={s.calAvatar}>
                  <Text style={s.calAvatarText}>
                    {cal.evaluador.full_name.charAt(0)}
                  </Text>
                </View>
                <View style={s.calInfo}>
                  <Text style={s.calNombre}>{cal.evaluador.full_name}</Text>
                  <Text style={s.calRuta} numberOfLines={1}>
                    {cal.ride.origen_nombre} → {cal.ride.destino_nombre}
                  </Text>
                </View>
                <View style={s.calPuntuacion}>
                  {'★'.repeat(cal.puntuacion).split('').map((_, i) => (
                    <Text key={i} style={s.calEstrella}>★</Text>
                  ))}
                </View>
              </View>
              {cal.comentario && (
                <Text style={s.calComentario}>"{cal.comentario}"</Text>
              )}
              <Text style={s.calFecha}>
                {new Date(cal.created_at).toLocaleDateString('es', { month: 'short', year: 'numeric' })}
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

function StatBox({ label, valor, sub, color }: {
  label: string; valor: string; sub: string; color: string;
}) {
  return (
    <View style={s.statBox}>
      <Text style={[s.statValor, { color }]}>{valor}</Text>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={s.statSub}>{sub}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#F9FAFB' },
  content:         { paddingBottom: 32 },
  errorBox:        { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  errorText:       { color: '#6B7280', fontSize: 15 },
  header: {
    backgroundColor: '#111827', paddingTop: 28, paddingBottom: 24,
    alignItems: 'center', gap: 10,
  },
  avatarContainer: { position: 'relative' },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#374151', alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: '#fff',
  },
  avatarText:      { color: '#fff', fontSize: 32, fontWeight: 'bold' },
  verificadoBadge: {
    position: 'absolute', bottom: 0, right: 0,
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: '#10B981', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#111827',
  },
  verificadoText:  { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  nombre:          { color: '#fff', fontSize: 22, fontWeight: '700' },
  badgesRow:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', paddingHorizontal: 16 },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20,
  },
  badgeText:       { color: '#E5E7EB', fontSize: 12 },
  statsGrid: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  statBox: {
    flex: 1, alignItems: 'center', paddingVertical: 16,
    borderRightWidth: 1, borderRightColor: '#F3F4F6',
  },
  statValor:       { fontSize: 22, fontWeight: '800' },
  statLabel:       { fontSize: 12, color: '#374151', fontWeight: '600', marginTop: 2 },
  statSub:         { fontSize: 11, color: '#9CA3AF', marginTop: 1 },
  seccion:         { padding: 16, gap: 12 },
  seccionTitulo:   { fontSize: 16, fontWeight: '700', color: '#111827' },
  distribucionContainer: { gap: 6 },
  distribucionFila:      { flexDirection: 'row', alignItems: 'center', gap: 8 },
  distribucionEstrella:  { width: 24, fontSize: 13, color: '#6B7280', textAlign: 'right' },
  distribucionBarra: {
    flex: 1, height: 8, backgroundColor: '#F3F4F6',
    borderRadius: 4, overflow: 'hidden',
  },
  distribucionRelleno:   { height: '100%', backgroundColor: '#F59E0B', borderRadius: 4 },
  distribucionCount:     { width: 24, fontSize: 12, color: '#9CA3AF', textAlign: 'center' },
  sinCals:         { color: '#9CA3AF', fontSize: 14, textAlign: 'center', paddingVertical: 12 },
  calCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14,
    borderWidth: 1, borderColor: '#E5E7EB', gap: 6,
  },
  calHeader:       { flexDirection: 'row', alignItems: 'center', gap: 10 },
  calAvatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center',
  },
  calAvatarText:   { fontSize: 14, fontWeight: '700', color: '#374151' },
  calInfo:         { flex: 1 },
  calNombre:       { fontSize: 14, fontWeight: '600', color: '#111827' },
  calRuta:         { fontSize: 12, color: '#9CA3AF', marginTop: 1 },
  calPuntuacion:   { flexDirection: 'row' },
  calEstrella:     { color: '#F59E0B', fontSize: 14 },
  calComentario:   { fontSize: 13, color: '#374151', fontStyle: 'italic', lineHeight: 19 },
  calFecha:        { fontSize: 11, color: '#9CA3AF' },
});

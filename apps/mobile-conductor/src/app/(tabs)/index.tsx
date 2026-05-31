// =============================================================================
// poolsar v0.2.2 — App Conductor: Pantalla Inicio
// Rediseño completo — estética consistente con app pasajero
// =============================================================================
import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { router }       from 'expo-router';
import { useQuery }     from '@tanstack/react-query';
import { useAuthStore } from '../../store/auth.store';
import { apiClient }    from '../../services/api.service';

interface ResumenConductor {
  ridesDisponibles:  number;
  ridesUsados:       number;
  planTipo:          string;
  periodoFin:        string;
  rideActivo:        { id: string; estado: string; asientosOcupados: number } | null;
  ratingPromedio:    number;
  ridesCompletados:  number;
}

const PLAN_COLOR: Record<string, string> = {
  free:   '#6B7280',
  basico: '#2563EB',
  pro:    '#7C3AED',
};

export default function HomeScreen() {
  const { user } = useAuthStore();

  const { data: resumen, isLoading } = useQuery<ResumenConductor>({
    queryKey: ['conductor', 'resumen'],
    queryFn:  () => apiClient.get<ResumenConductor>('/users/conductor/resumen'),
    refetchInterval: 60_000,
  });

  const nombre = user?.fullName?.split(' ')[0] ?? 'Conductor';
  const hora   = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 18 ? 'Buenas tardes' : 'Buenas noches';

  const pctRides = resumen
    ? Math.round((resumen.ridesUsados / Math.max(resumen.ridesUsados + resumen.ridesDisponibles, 1)) * 100)
    : 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.saludo}>{saludo},</Text>
          <Text style={styles.nombre}>{nombre} 👋</Text>
        </View>
        <TouchableOpacity
          style={styles.avatarBtn}
          onPress={() => router.push('/(tabs)/perfil')}
        >
          <Text style={styles.avatarLetra}>{nombre.charAt(0)}</Text>
        </TouchableOpacity>
      </View>

      {/* Ride activo */}
      {isLoading ? (
        <ActivityIndicator style={{ marginVertical: 20 }} color="#111827" />
      ) : resumen?.rideActivo ? (
        <TouchableOpacity
          style={styles.rideActivo}
          onPress={() => router.push(`/rides/${resumen.rideActivo!.id}`)}
          activeOpacity={0.85}
        >
          <View style={styles.rideActivoHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={styles.dotVerde} />
              <Text style={styles.rideActivoLabel}>Ride en curso</Text>
            </View>
            <Text style={styles.rideActivoVer}>Ver →</Text>
          </View>
          <Text style={styles.rideActivoEstado}>
            {resumen.rideActivo.estado.replace(/_/g, ' ')} · {resumen.rideActivo.asientosOcupados} pasajero(s)
          </Text>
        </TouchableOpacity>
      ) : null}

      {/* Plan y rides */}
      {resumen && (
        <View style={styles.planCard}>
          <View style={styles.planHeader}>
            <Text style={styles.planTitulo}>Mi plan</Text>
            <View style={[styles.planBadge, { backgroundColor: PLAN_COLOR[resumen.planTipo] + '20' }]}>
              <Text style={[styles.planBadgeText, { color: PLAN_COLOR[resumen.planTipo] }]}>
                {resumen.planTipo.toUpperCase()}
              </Text>
            </View>
          </View>
          <View style={styles.ridesRow}>
            <Text style={styles.ridesNum}>{resumen.ridesDisponibles}</Text>
            <Text style={styles.ridesLabel}> rides disponibles</Text>
          </View>
          <View style={styles.progreso}>
            <View style={[styles.progresoFill, {
              width: `${pctRides}%` as `${number}%`,
              backgroundColor: pctRides >= 90 ? '#EF4444' : pctRides >= 70 ? '#F59E0B' : '#22C55E',
            }]} />
          </View>
          <Text style={styles.progresoLabel}>
            {resumen.ridesUsados} usados · vence {new Date(resumen.periodoFin).toLocaleDateString('es', { day: '2-digit', month: 'short' })}
          </Text>
        </View>
      )}

      {/* Stats */}
      {resumen && (
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>★ {Number(resumen.ratingPromedio).toFixed(1)}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{resumen.ridesCompletados}</Text>
            <Text style={styles.statLabel}>Completados</Text>
          </View>
        </View>
      )}

      {/* Acciones principales */}
      <Text style={styles.seccionTitulo}>¿Qué deseas hacer?</Text>

      <TouchableOpacity
        style={styles.btnPrincipal}
        onPress={() => router.push('/(tabs)/crear')}
        activeOpacity={0.85}
      >
        <Text style={styles.btnPrincipalIcon}>➕</Text>
        <View style={styles.btnPrincipalTextos}>
          <Text style={styles.btnPrincipalTitulo}>Crear un ride</Text>
          <Text style={styles.btnPrincipalSub}>Publica un viaje para pasajeros</Text>
        </View>
        <Text style={styles.btnPrincipalFlecha}>→</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.btnPrincipal, { marginTop: 8 }]}
        onPress={() => router.push('/(tabs)/rides')}
        activeOpacity={0.85}
      >
        <Text style={styles.btnPrincipalIcon}>🚗</Text>
        <View style={styles.btnPrincipalTextos}>
          <Text style={styles.btnPrincipalTitulo}>Mis rides</Text>
          <Text style={styles.btnPrincipalSub}>Ver y gestionar tus viajes</Text>
        </View>
        <Text style={styles.btnPrincipalFlecha}>→</Text>
      </TouchableOpacity>

      {/* Accesos rápidos */}
      <Text style={[styles.seccionTitulo, { marginTop: 24 }]}>Accesos rápidos</Text>
      <View style={styles.shortcuts}>
        {[
          { label: 'Perfil',      emoji: '👤', href: '/(tabs)/perfil'  },
          { label: 'Historial',   emoji: '📋', href: '/historial'      },
          { label: 'Telemetría',  emoji: '📊', href: '/resumen'        },
          { label: 'SOS',         emoji: '🆘', href: '/sos'            },
        ].map(({ label, emoji, href }) => (
          <TouchableOpacity
            key={href}
            style={styles.shortcut}
            onPress={() => router.push(href as Parameters<typeof router.push>[0])}
            activeOpacity={0.7}
          >
            <Text style={styles.shortcutEmoji}>{emoji}</Text>
            <Text style={styles.shortcutLabel}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Tip */}
      <View style={styles.tipCard}>
        <Text style={styles.tipEmoji}>💡</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.tipTitulo}>Mantén tu score alto</Text>
          <Text style={styles.tipTexto}>
            Frena suave, mantén velocidad constante y sigue la ruta para mejorar tu driving score.
          </Text>
        </View>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:            { flex: 1, backgroundColor: '#F9FAFB' },
  content:              { padding: 20, paddingBottom: 40 },
  header:               { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  saludo:               { fontSize: 16, color: '#6B7280' },
  nombre:               { fontSize: 28, fontWeight: '700', color: '#111827', marginTop: 2 },
  avatarBtn:            { width: 44, height: 44, borderRadius: 22, backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  avatarLetra:          { color: '#fff', fontSize: 18, fontWeight: '700' },
  rideActivo:           { backgroundColor: '#111827', borderRadius: 16, padding: 16, marginBottom: 16 },
  rideActivoHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  dotVerde:             { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22C55E' },
  rideActivoLabel:      { color: '#fff', fontSize: 13, fontWeight: '600' },
  rideActivoVer:        { color: '#9CA3AF', fontSize: 12 },
  rideActivoEstado:     { color: '#D1D5DB', fontSize: 13, textTransform: 'capitalize' },
  planCard:             { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  planHeader:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  planTitulo:           { fontSize: 15, fontWeight: '700', color: '#111827' },
  planBadge:            { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  planBadgeText:        { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  ridesRow:             { flexDirection: 'row', alignItems: 'baseline', marginBottom: 8 },
  ridesNum:             { fontSize: 36, fontWeight: '800', color: '#111827' },
  ridesLabel:           { fontSize: 15, color: '#6B7280' },
  progreso:             { height: 6, backgroundColor: '#F3F4F6', borderRadius: 3, overflow: 'hidden', marginBottom: 6 },
  progresoFill:         { height: '100%', borderRadius: 3 },
  progresoLabel:        { fontSize: 12, color: '#9CA3AF' },
  statsRow:             { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statCard:             { flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  statVal:              { fontSize: 22, fontWeight: '800', color: '#111827' },
  statLabel:            { fontSize: 12, color: '#6B7280', marginTop: 2 },
  seccionTitulo:        { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 12 },
  btnPrincipal:         { backgroundColor: '#fff', borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#E5E7EB', elevation: 1 },
  btnPrincipalIcon:     { fontSize: 28 },
  btnPrincipalTextos:   { flex: 1 },
  btnPrincipalTitulo:   { fontSize: 16, fontWeight: '600', color: '#111827' },
  btnPrincipalSub:      { fontSize: 13, color: '#6B7280', marginTop: 2 },
  btnPrincipalFlecha:   { fontSize: 18, color: '#9CA3AF' },
  shortcuts:            { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  shortcut:             { width: '47%', backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  shortcutEmoji:        { fontSize: 28, marginBottom: 8 },
  shortcutLabel:        { fontSize: 13, fontWeight: '600', color: '#374151' },
  tipCard:              { backgroundColor: '#FFFBEB', borderRadius: 12, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  tipEmoji:             { fontSize: 24 },
  tipTitulo:            { fontSize: 14, fontWeight: '600', color: '#92400E', marginBottom: 4 },
  tipTexto:             { fontSize: 12, color: '#78350F', lineHeight: 18 },
});
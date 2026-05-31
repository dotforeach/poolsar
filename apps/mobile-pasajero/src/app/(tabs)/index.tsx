// =============================================================================
// poolsar v0.2.2 — App Pasajero: Pantalla Inicio
// Acceso rápido a buscar rides, estado del último ride activo
// =============================================================================
import React from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, ActivityIndicator,
} from 'react-native';
import { router }        from 'expo-router';
import { useQuery }      from '@tanstack/react-query';
import { useAuthStore }  from '../../store/auth.store';
import { apiClient }     from '../../services/api.service';
import type { Ride }     from '@poolsar/types';

const ESTADO_COLOR: Record<string, string> = {
  publicado:          '#D97706',
  en_camino_pasajero: '#2563EB',
  en_curso:           '#059669',
  completado:         '#6B7280',
};

export default function PasajeroHomeScreen() {
  const { user } = useAuthStore();

  const { data: rideActivo, isLoading } = useQuery<Ride | null>({
    queryKey: ['pasajero', 'ride-activo'],
    queryFn:  async () => {
      try {
        const res = await apiClient.get<Ride[]>('/rides/pasajero/activo');
        return Array.isArray(res) ? (res[0] ?? null) : null;
      } catch {
        return null;
      }
    },
    refetchInterval: 30_000,
  });

  const nombre = user?.fullName?.split(' ')[0] ?? 'Pasajero';
  const hora   = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 18 ? 'Buenas tardes' : 'Buenas noches';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Saludo */}
      <View style={styles.header}>
        <Text style={styles.saludo}>{saludo},</Text>
        <Text style={styles.nombre}>{nombre} 👋</Text>
      </View>

      {/* Ride activo */}
      {isLoading ? (
        <ActivityIndicator style={{ marginVertical: 20 }} color="#111827" />
      ) : rideActivo ? (
        <TouchableOpacity
          style={styles.rideActivo}
          onPress={() => router.push(`/rides/${rideActivo.id}`)}
          activeOpacity={0.85}
        >
          <View style={styles.rideActivoHeader}>
            <View style={styles.rideActivoBadge}>
              <View style={[styles.dot, { backgroundColor: ESTADO_COLOR[rideActivo.estado] ?? '#6B7280' }]} />
              <Text style={styles.rideActivoEstado}>
                {rideActivo.estado.replace(/_/g, ' ')}
              </Text>
            </View>
            <Text style={styles.rideActivoVer}>Ver detalles →</Text>
          </View>
          <Text style={styles.rideActivoRuta} numberOfLines={1}>
            📍 {rideActivo.origenNombre}
          </Text>
          <Text style={styles.rideActivoRuta} numberOfLines={1}>
            🏁 {rideActivo.destinoNombre}
          </Text>
          <Text style={styles.rideActivoHora}>
            🕐 {new Date(rideActivo.horaSalida).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.sinRide}>
          <Text style={styles.sinRideText}>No tienes rides activos</Text>
        </View>
      )}

      {/* Acciones rápidas */}
      <Text style={styles.seccionTitulo}>¿A dónde vas hoy?</Text>

      <TouchableOpacity
        style={styles.btnBuscar}
        onPress={() => router.push('/(tabs)/buscar')}
        activeOpacity={0.85}
      >
        <Text style={styles.btnBuscarIcon}>🔍</Text>
        <View style={styles.btnBuscarTextos}>
          <Text style={styles.btnBuscarTitulo}>Buscar un ride</Text>
          <Text style={styles.btnBuscarSub}>Encuentra conductores cerca de ti</Text>
        </View>
        <Text style={styles.btnBuscarFlecha}>→</Text>
      </TouchableOpacity>

      {/* Accesos directos */}
      <Text style={styles.seccionTitulo}>Accesos rápidos</Text>
      <View style={styles.shortcuts}>
        {[
          { label: 'Mis viajes',  emoji: '🗺️', href: '/(tabs)/mis-viajes'  },
          { label: 'Mis rides',   emoji: '🚗', href: '/(tabs)/mis-rides'   },
          { label: 'Mi perfil',   emoji: '👤', href: '/(tabs)/perfil'      },
          { label: 'Historial',   emoji: '📋', href: '/historial'          },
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

      {/* Tip de seguridad */}
      <View style={styles.tipCard}>
        <Text style={styles.tipEmoji}>🛡️</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.tipTitulo}>Viaja seguro</Text>
          <Text style={styles.tipTexto}>
            Verifica la placa del vehículo antes de abordar. Usa el botón SOS si necesitas ayuda.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#F9FAFB' },
  content:            { padding: 20, paddingBottom: 40 },
  header:             { marginBottom: 20 },
  saludo:             { fontSize: 16, color: '#6B7280' },
  nombre:             { fontSize: 28, fontWeight: '700', color: '#111827', marginTop: 2 },
  rideActivo:         { backgroundColor: '#111827', borderRadius: 16, padding: 16, marginBottom: 24 },
  rideActivoHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  rideActivoBadge:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot:                { width: 8, height: 8, borderRadius: 4 },
  rideActivoEstado:   { color: '#fff', fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  rideActivoVer:      { color: '#9CA3AF', fontSize: 12 },
  rideActivoRuta:     { color: '#fff', fontSize: 14, marginBottom: 4 },
  rideActivoHora:     { color: '#9CA3AF', fontSize: 12, marginTop: 4 },
  sinRide:            { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 24, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  sinRideText:        { color: '#9CA3AF', fontSize: 14 },
  seccionTitulo:      { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 12 },
  btnBuscar:          { backgroundColor: '#fff', borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24, borderWidth: 1, borderColor: '#E5E7EB', elevation: 2 },
  btnBuscarIcon:      { fontSize: 28 },
  btnBuscarTextos:    { flex: 1 },
  btnBuscarTitulo:    { fontSize: 16, fontWeight: '600', color: '#111827' },
  btnBuscarSub:       { fontSize: 13, color: '#6B7280', marginTop: 2 },
  btnBuscarFlecha:    { fontSize: 18, color: '#9CA3AF' },
  shortcuts:          { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 24 },
  shortcut:           { width: '47%', backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  shortcutEmoji:      { fontSize: 28, marginBottom: 8 },
  shortcutLabel:      { fontSize: 13, fontWeight: '600', color: '#374151' },
  tipCard:            { backgroundColor: '#EFF6FF', borderRadius: 12, padding: 14, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  tipEmoji:           { fontSize: 24 },
  tipTitulo:          { fontSize: 14, fontWeight: '600', color: '#1D4ED8', marginBottom: 4 },
  tipTexto:           { fontSize: 12, color: '#3730A3', lineHeight: 18 },
});
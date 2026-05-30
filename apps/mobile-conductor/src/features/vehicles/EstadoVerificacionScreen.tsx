// =============================================================================
// poolsar v0.2.0 — App Conductor: Pantalla estado de verificación
// Se muestra cuando el conductor no tiene vehículos verificados todavía.
// Explica el proceso y permite agregar otro vehículo o contactar soporte.
// apps/mobile-conductor/src/features/vehicles/EstadoVerificacionScreen.tsx
// =============================================================================
import React from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, ActivityIndicator, Linking,
} from 'react-native';
import { useQuery }   from '@tanstack/react-query';
import { router }     from 'expo-router';
import { apiClient }  from '../../services/api.service';
import { diasRestantesSuscripcion } from '@poolsar/utils';

interface Vehiculo {
  id:                    string;
  placa:                 string;
  marca:                 string;
  modelo:                string;
  anio:                  number;
  color:                 string;
  verificado:            boolean;
  activo:                boolean;
  soat_estado:           string;
  revision_tecnica_estado: string;
}

const ESTADO_CONFIG: Record<string, { label: string; color: string; bg: string; emoji: string }> = {
  pendiente:  { label: 'En revisión',  color: '#92400E', bg: '#FEF3C7', emoji: '⏳' },
  aprobado:   { label: 'Aprobado',     color: '#065F46', bg: '#D1FAE5', emoji: '✅' },
  rechazado:  { label: 'Rechazado',    color: '#991B1B', bg: '#FEE2E2', emoji: '❌' },
  vencido:    { label: 'Vencido',      color: '#7C3AED', bg: '#EDE9FE', emoji: '⚠️' },
};

export default function EstadoVerificacionScreen() {
  const { data: vehiculos, isLoading } = useQuery<Vehiculo[]>({
    queryKey: ['mis-vehiculos'],
    queryFn:  () => apiClient.get<Vehiculo[]>('/vehicles'),
    refetchInterval: 30_000, // Verificar cada 30s por si el moderador aprobó
  });

  if (isLoading) {
    return (
      <View style={s.centered}>
        <ActivityIndicator size="large" color="#111827" />
      </View>
    );
  }

  const tienePendiente  = vehiculos?.some((v) => !v.verificado);
  const tieneAprobado   = vehiculos?.some((v) => v.verificado && v.activo);
  const sinVehiculos    = !vehiculos?.length;

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      {/* Estado general */}
      <View style={s.estadoHeader}>
        <Text style={s.estadoEmoji}>
          {tieneAprobado ? '🚗' : tienePendiente ? '⏳' : '🚫'}
        </Text>
        <Text style={s.estadoTitulo}>
          {tieneAprobado
            ? '¡Tu vehículo está verificado!'
            : tienePendiente
            ? 'Verificación en progreso'
            : 'Sin vehículos registrados'}
        </Text>
        <Text style={s.estadoSub}>
          {tieneAprobado
            ? 'Ya puedes crear rides y ganar dinero.'
            : tienePendiente
            ? 'Nuestro equipo está revisando tu vehículo. Tiempo estimado: 24–48 horas.'
            : 'Agrega tu vehículo para empezar a publicar rides.'}
        </Text>
      </View>

      {/* Timeline del proceso */}
      {!tieneAprobado && (
        <View style={s.timeline}>
          <Text style={s.timelineTitulo}>¿Cómo funciona el proceso?</Text>
          {[
            { paso: '1', label: 'Registras tu vehículo',            done: !sinVehiculos },
            { paso: '2', label: 'Nuestro equipo revisa los datos',  done: false, activo: tienePendiente },
            { paso: '3', label: 'Recibes notificación de aprobación', done: false },
            { paso: '4', label: 'Ya puedes publicar rides',         done: false },
          ].map(({ paso, label, done, activo }) => (
            <View key={paso} style={s.timelineFila}>
              <View style={[
                s.timelineDot,
                done   && s.timelineDotDone,
                activo && s.timelineDotActivo,
              ]}>
                <Text style={s.timelineDotText}>{done ? '✓' : paso}</Text>
              </View>
              <Text style={[s.timelineLabel, done && s.timelineLabelDone]}>
                {label}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Lista de vehículos */}
      {(vehiculos ?? []).length > 0 && (
        <View style={s.seccion}>
          <Text style={s.seccionTitulo}>Mis vehículos</Text>
          {vehiculos!.map((v) => {
            const soatCfg = ESTADO_CONFIG[v.soat_estado]       ?? ESTADO_CONFIG['pendiente']!;
            const revCfg  = ESTADO_CONFIG[v.revision_tecnica_estado] ?? ESTADO_CONFIG['pendiente']!;
            return (
              <View key={v.id} style={s.vehiculoCard}>
                <View style={s.vehiculoHeader}>
                  <View>
                    <Text style={s.vehiculoPlaca}>{v.placa}</Text>
                    <Text style={s.vehiculoDesc}>
                      {v.color} {v.marca} {v.modelo} {v.anio}
                    </Text>
                  </View>
                  <View style={[
                    s.vehiculoEstado,
                    { backgroundColor: v.verificado ? '#D1FAE5' : '#FEF3C7' },
                  ]}>
                    <Text style={{ fontSize: 12, fontWeight: '700',
                      color: v.verificado ? '#065F46' : '#92400E' }}>
                      {v.verificado ? '✓ Verificado' : '⏳ Pendiente'}
                    </Text>
                  </View>
                </View>

                {/* Documentos */}
                <View style={s.docsFila}>
                  <View style={[s.docBadge, { backgroundColor: soatCfg.bg }]}>
                    <Text style={[s.docBadgeText, { color: soatCfg.color }]}>
                      {soatCfg.emoji} SOAT {soatCfg.label}
                    </Text>
                  </View>
                  <View style={[s.docBadge, { backgroundColor: revCfg.bg }]}>
                    <Text style={[s.docBadgeText, { color: revCfg.color }]}>
                      {revCfg.emoji} Rev. Técnica {revCfg.label}
                    </Text>
                  </View>
                </View>

                {/* Si está rechazado, mostrar qué hacer */}
                {v.soat_estado === 'rechazado' || v.revision_tecnica_estado === 'rechazado' ? (
                  <Text style={s.rechazadoNota}>
                    ⚠️ Algún documento fue rechazado. Contacta soporte para más información.
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {/* Acciones */}
      <View style={s.acciones}>
        <TouchableOpacity
          style={s.btnPrimary}
          onPress={() => router.push({ pathname: '/vehiculos/nuevo', params: { onboarding: '0' } })}
        >
          <Text style={s.btnPrimaryText}>
            {sinVehiculos ? '+ Agregar vehículo' : '+ Agregar otro vehículo'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.btnSecondary}
          onPress={() => {
            const msg = encodeURIComponent('Hola, tengo una pregunta sobre la verificación de mi vehículo en poolsar.');
            Linking.openURL(`https://wa.me/50200000000?text=${msg}`);
          }}
        >
          <Text style={s.btnSecondaryText}>💬 Contactar soporte por WhatsApp</Text>
        </TouchableOpacity>

        {tieneAprobado && (
          <TouchableOpacity
            style={s.btnGo}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={s.btnGoText}>Ir a la app →</Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#F9FAFB' },
  content:            { padding: 20, gap: 16, paddingBottom: 40 },
  centered:           { flex: 1, alignItems: 'center', justifyContent: 'center' },
  estadoHeader: {
    backgroundColor: '#fff', borderRadius: 16,
    padding: 24, alignItems: 'center', gap: 10,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  estadoEmoji:        { fontSize: 56 },
  estadoTitulo:       { fontSize: 20, fontWeight: '800', color: '#111827', textAlign: 'center' },
  estadoSub:          { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 21 },
  timeline: {
    backgroundColor: '#fff', borderRadius: 16, padding: 20,
    gap: 14, borderWidth: 1, borderColor: '#E5E7EB',
  },
  timelineTitulo:     { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 4 },
  timelineFila:       { flexDirection: 'row', alignItems: 'center', gap: 12 },
  timelineDot: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center',
  },
  timelineDotDone:    { backgroundColor: '#111827' },
  timelineDotActivo:  { backgroundColor: '#F59E0B' },
  timelineDotText:    { fontSize: 12, fontWeight: '700', color: '#fff' },
  timelineLabel:      { fontSize: 14, color: '#6B7280', flex: 1 },
  timelineLabelDone:  { color: '#111827', fontWeight: '500' },
  seccion:            { gap: 10 },
  seccionTitulo:      { fontSize: 16, fontWeight: '700', color: '#111827' },
  vehiculoCard: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14,
    gap: 10, borderWidth: 1, borderColor: '#E5E7EB',
  },
  vehiculoHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  vehiculoPlaca:      { fontSize: 18, fontWeight: '800', color: '#111827', fontFamily: 'monospace' },
  vehiculoDesc:       { fontSize: 13, color: '#6B7280', marginTop: 2 },
  vehiculoEstado: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
  },
  docsFila:           { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  docBadge:           { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  docBadgeText:       { fontSize: 11, fontWeight: '600' },
  rechazadoNota:      { fontSize: 12, color: '#DC2626', lineHeight: 18 },
  acciones:           { gap: 10 },
  btnPrimary: {
    backgroundColor: '#111827', borderRadius: 14,
    paddingVertical: 15, alignItems: 'center',
  },
  btnPrimaryText:     { color: '#fff', fontSize: 15, fontWeight: '700' },
  btnSecondary: {
    backgroundColor: '#fff', borderRadius: 14,
    paddingVertical: 15, alignItems: 'center',
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  btnSecondaryText:   { color: '#374151', fontSize: 15, fontWeight: '500' },
  btnGo: {
    backgroundColor: '#059669', borderRadius: 14,
    paddingVertical: 15, alignItems: 'center',
  },
  btnGoText:          { color: '#fff', fontSize: 15, fontWeight: '700' },
});

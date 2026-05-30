// =============================================================================
// poolsar v0.1.0 — App Pasajero: Detalle del Ride + Verificación PIN
// Al abordar: confirmar PIN con el conductor para marcar abordaje.
// Durante el viaje: mapa en vivo + botón SOS siempre visible.
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, TextInput, Linking,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, router } from 'expo-router';
import { apiClient }    from '../../services/api.service';
import { MapaRide }     from '../map/MapaRide';
import { SosPantalla }  from '../sos/SosPantalla';
import type { Ride }    from '@poolsar/types';

type Tab = 'info' | 'mapa' | 'sos';

export default function DetalleRidePasajeroScreen() {
  const { id: rideId }  = useLocalSearchParams<{ id: string }>();
  const queryClient     = useQueryClient();
  const [tab, setTab]   = useState<Tab>('info');
  const [pin, setPin]   = useState('');
  const [compartiendo, setCompartiendo] = useState(false);

  const { data: ride, isLoading } = useQuery<Ride & Record<string, unknown>>({
    queryKey: ['ride', rideId],
    queryFn:  () => apiClient.get<Ride & Record<string, unknown>>(`/rides/${rideId}`),
    refetchInterval: 15000,
  });

  // Confirmar PIN para abordar
  const { mutate: confirmarPin, isPending: confirmando } = useMutation({
    mutationFn: () => apiClient.post(`/rides/${rideId}/confirmar-pin`, { pin }),
    onSuccess:  () => {
      queryClient.invalidateQueries({ queryKey: ['ride', rideId] });
      Alert.alert('✓ Abordaje confirmado', 'El conductor ha sido notificado. ¡Buen viaje!');
    },
    onError: () => Alert.alert('PIN incorrecto', 'Verifica el PIN con el conductor.'),
  });

  // Compartir viaje en vivo (genera link público)
  const compartirViaje = async () => {
    const link = `https://poolsar.app/live/${rideId}`;
    Alert.alert('Compartir viaje', `Comparte este link con tu contacto de emergencia:\n\n${link}`, [
      { text: 'Copiar link', onPress: () => {} },
      { text: 'Cerrar' },
    ]);
  };

  if (isLoading || !ride) return <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />;

  const estaEnRide  = ['en_camino_pasajero', 'en_curso'].includes(ride.estado);
  const rideActivo  = ride.estado === 'en_curso';

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.conductorRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {String(ride['conductor_nombre'] ?? '?').charAt(0)}
            </Text>
          </View>
          <View style={styles.conductorInfo}>
            <Text style={styles.conductorNombre}>{String(ride['conductor_nombre'] ?? '')}</Text>
            <Text style={styles.conductorRating}>
              ★ {Number(ride['conductor_rating'] ?? 0).toFixed(1)} · Score {Number(ride['conductor_score'] ?? 0).toFixed(0)}
            </Text>
          </View>
          <View style={styles.conductorAcciones}>
            <View style={[styles.estadoBadge]}>
              <Text style={styles.estadoText}>{ride.estado.replace(/_/g, ' ')}</Text>
            </View>
            {/* Botón WhatsApp — solo cuando el ride está activo */}
            {estaEnRide && ride['conductor_telefono'] && (
              <TouchableOpacity
                style={styles.btnWhatsapp}
                onPress={() => {
                  const tel = String(ride['conductor_telefono']).replace(/\D/g, '');
                  Linking.openURL(`https://wa.me/${tel}?text=Hola, soy tu pasajero en el ride de hoy 👋`);
                }}
              >
                <Text style={styles.btnWhatsappText}>💬 WhatsApp</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Vehículo */}
        <View style={styles.vehiculoRow}>
          <Text style={styles.vehiculoPlaca}>{String(ride['vehiculo_placa'] ?? '')}</Text>
          <Text style={styles.vehiculoDesc}>
            {String(ride['vehiculo_color'] ?? '')} {String(ride['vehiculo_marca'] ?? '')} {String(ride['vehiculo_modelo'] ?? '')}
          </Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['info', 'mapa', 'sos'] as Tab[]).map((t) => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'info' ? '📋 Info' : t === 'mapa' ? '🗺️ Mapa' : '🚨 SOS'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* INFO */}
      {tab === 'info' && (
        <ScrollView style={styles.tabContent}>
          {/* Ruta */}
          <View style={styles.rutaCard}>
            <View style={styles.rutaPunto}>
              <View style={[styles.dot, { backgroundColor: '#22C55E' }]} />
              <View>
                <Text style={styles.rutaNombre}>{ride.origenNombre}</Text>
                <Text style={styles.rutaDireccion}>{ride.origenDireccion}</Text>
              </View>
            </View>
            <View style={styles.rutaLinea} />
            <View style={styles.rutaPunto}>
              <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
              <View>
                <Text style={styles.rutaNombre}>{ride.destinoNombre}</Text>
                <Text style={styles.rutaDireccion}>{ride.destinoDireccion}</Text>
              </View>
            </View>
          </View>

          {/* Detalles */}
          <View style={styles.detallesCard}>
            <DetalleRow label="Hora de salida" valor={new Date(ride.horaSalida).toLocaleString('es')} />
            <DetalleRow label="Asientos disponibles" valor={`${ride.asientosDisponibles - ride.asientosOcupados} de ${ride.asientosDisponibles}`} />
            <DetalleRow label="Precio" valor={ride.precioSugerido ? `$${ride.precioSugerido}` : 'Gratis'} />
            {ride.permiteEquipaje && <DetalleRow label="Equipaje" valor="✓ Permitido" />}
            {ride.soloMujeres && <DetalleRow label="Solo mujeres" valor="✓" />}
            {ride.notas && <DetalleRow label="Notas" valor={ride.notas as string} />}
          </View>

          {/* PIN de verificación — solo cuando el ride está en camino */}
          {estaEnRide && (
            <View style={styles.pinCard}>
              <Text style={styles.pinTitulo}>Confirmar abordaje</Text>
              <Text style={styles.pinInstruccion}>
                Pide el PIN de 4 dígitos al conductor antes de subir al vehículo.
              </Text>
              <View style={styles.pinInput}>
                <TextInput
                  style={styles.pinTextInput}
                  value={pin}
                  onChangeText={setPin}
                  maxLength={4}
                  keyboardType="number-pad"
                  placeholder="0000"
                  placeholderTextColor="#D1D5DB"
                />
                <TouchableOpacity
                  style={[styles.btnConfirmarPin, (!pin || pin.length < 4 || confirmando) && styles.btnDisabled]}
                  onPress={() => confirmarPin()}
                  disabled={!pin || pin.length < 4 || confirmando}
                >
                  {confirmando
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={styles.btnConfirmarPinText}>Confirmar</Text>
                  }
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Compartir viaje */}
          <TouchableOpacity style={styles.btnCompartir} onPress={compartirViaje}>
            <Text style={styles.btnCompartirText}>📤 Compartir viaje con contacto de emergencia</Text>
          </TouchableOpacity>
        </ScrollView>
      )}

      {/* MAPA */}
      {tab === 'mapa' && rideActivo && (
        <MapaRide
          rideId={rideId!}
          conductorId={String(ride.conductorId)}
          origenLat={Number(ride.origenLat)}
          origenLng={Number(ride.origenLng)}
          destinoLat={Number(ride.destinoLat)}
          destinoLng={Number(ride.destinoLng)}
          rutaPolilinea={ride.rutaPolilinea ?? undefined}
        />
      )}
      {tab === 'mapa' && !rideActivo && (
        <View style={styles.center}>
          <Text style={styles.emptyText}>El mapa en vivo se activa cuando el conductor inicia el viaje.</Text>
        </View>
      )}

      {/* SOS */}
      {tab === 'sos' && <SosPantalla rideId={rideId} />}
    </View>
  );
}

function DetalleRow({ label, valor }: { label: string; valor: string }) {
  return (
    <View style={styles.detalleRow}>
      <Text style={styles.detalleLabel}>{label}</Text>
      <Text style={styles.detalleValor}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container:         { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    backgroundColor: '#fff', padding: 16,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  conductorRow:      { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  conductorAcciones: { alignItems: 'flex-end', gap: 6 },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center',
  },
  avatarText:        { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  conductorInfo:     { flex: 1 },
  conductorNombre:   { fontSize: 16, fontWeight: '700', color: '#111827' },
  conductorRating:   { fontSize: 13, color: '#6B7280', marginTop: 2 },
  estadoBadge:       { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: '#F3F4F6' },
  btnWhatsapp: {
    backgroundColor: '#25D366', borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  btnWhatsappText:   { color: '#fff', fontSize: 12, fontWeight: '700' },
  estadoText:        { fontSize: 11, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  vehiculoRow:       { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  vehiculoPlaca:     { fontFamily: 'monospace', fontSize: 20, fontWeight: 'bold', color: '#111827' },
  vehiculoDesc:      { fontSize: 14, color: '#6B7280' },
  tabs: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  tab:               { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive:         { borderBottomWidth: 2, borderBottomColor: '#111827' },
  tabText:           { fontSize: 13, color: '#9CA3AF', fontWeight: '500' },
  tabTextActive:     { color: '#111827' },
  tabContent:        { flex: 1, padding: 16 },
  rutaCard: {
    backgroundColor: '#fff', borderRadius: 12,
    padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  rutaPunto:         { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  dot:               { width: 12, height: 12, borderRadius: 6, marginTop: 3 },
  rutaLinea:         { width: 1.5, height: 16, backgroundColor: '#D1D5DB', marginLeft: 5.5, marginVertical: 4 },
  rutaNombre:        { fontSize: 15, fontWeight: '600', color: '#111827' },
  rutaDireccion:     { fontSize: 13, color: '#6B7280', marginTop: 1 },
  detallesCard: {
    backgroundColor: '#fff', borderRadius: 12,
    padding: 8, marginBottom: 12,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  detalleRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 12, paddingHorizontal: 8,
    borderBottomWidth: 1, borderBottomColor: '#F9FAFB',
  },
  detalleLabel:      { fontSize: 14, color: '#6B7280' },
  detalleValor:      { fontSize: 14, fontWeight: '500', color: '#111827' },
  pinCard: {
    backgroundColor: '#FFFBEB', borderRadius: 12, padding: 16,
    marginBottom: 12, borderWidth: 1, borderColor: '#FDE68A',
  },
  pinTitulo:         { fontSize: 15, fontWeight: '700', color: '#92400E', marginBottom: 6 },
  pinInstruccion:    { fontSize: 13, color: '#78350F', marginBottom: 14, lineHeight: 20 },
  pinInput:          { flexDirection: 'row', gap: 10 },
  pinTextInput: {
    flex: 1, borderWidth: 2, borderColor: '#FCD34D', borderRadius: 10,
    padding: 14, fontSize: 24, fontWeight: 'bold', fontFamily: 'monospace',
    textAlign: 'center', color: '#111827', backgroundColor: '#fff',
    letterSpacing: 12,
  },
  btnConfirmarPin: {
    backgroundColor: '#111827', borderRadius: 10,
    paddingHorizontal: 18, justifyContent: 'center',
  },
  btnConfirmarPinText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  btnDisabled:       { opacity: 0.4 },
  btnCompartir: {
    backgroundColor: '#EFF6FF', borderRadius: 12, padding: 14,
    alignItems: 'center', marginBottom: 20,
  },
  btnCompartirText:  { color: '#1D4ED8', fontSize: 14, fontWeight: '500' },
  center:            { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyText:         { color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
});

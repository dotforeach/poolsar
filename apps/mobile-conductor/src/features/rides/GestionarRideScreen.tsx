// @ts-nocheck
// =============================================================================
// poolsar v0.1.0 — App Conductor: Gestionar Solicitudes de un Ride
// Acepta/rechaza pasajeros. Verifica PIN. Inicia y finaliza el viaje.
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, Linking,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { apiClient } from '../../services/api.service';
import { MapaRide }  from '../map/MapaRide';
import { SosPantalla } from '../sos/SosPantalla';
import type { Ride } from '@poolsar/types';

async function getSolicitudes(rideId: string) {
  return apiClient.get<unknown[]>(`/rides/${rideId}/solicitudes`);
}
async function responderSolicitud(solicitudId: string, estado: 'aceptada' | 'rechazada') {
  return apiClient.patch(`/rides/solicitudes/${solicitudId}`, { estado });
}
async function actualizarEstadoRide(rideId: string, estado: string) {
  return apiClient.patch(`/rides/${rideId}/estado`, { estado });
}

type Tab = 'solicitudes' | 'mapa' | 'sos';

export default function GestionarRideScreen() {
  const { id: rideId }  = useLocalSearchParams<{ id: string }>();
  const queryClient     = useQueryClient();
  const [tab, setTab]   = useState<Tab>('solicitudes');

  const { data: ride } = useQuery<Ride>({
    queryKey: ['ride', rideId],
    queryFn:  () => apiClient.get<Ride>(`/rides/${rideId}`),
  });

  const { data: solicitudes, isLoading } = useQuery<unknown[]>({
    queryKey: ['ride', rideId, 'solicitudes'],
    queryFn:  () => getSolicitudes(rideId!),
    enabled:  !!rideId,
    refetchInterval: 10000,
  });

  const { mutate: responder, isPending: respondiendo } = useMutation({
    mutationFn: ({ id, estado }: { id: string; estado: 'aceptada' | 'rechazada' }) =>
      responderSolicitud(id, estado),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ride', rideId, 'solicitudes'] }),
    onError:   (e: Error) => Alert.alert('Error', e.message),
  });

  const { mutate: cambiarEstado, isPending: cambiando } = useMutation({
    mutationFn: (estado: string) => actualizarEstadoRide(rideId!, estado),
    onSuccess:  () => {
      queryClient.invalidateQueries({ queryKey: ['ride', rideId] });
      queryClient.invalidateQueries({ queryKey: ['rides', 'mis-rides'] });
    },
    onError: (e: Error) => Alert.alert('Error', e.message),
  });

  const confirmarIniciar = () =>
    Alert.alert('Iniciar viaje', '¿Confirmás que todos los pasajeros abordaron?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Iniciar', onPress: () => cambiarEstado('en_curso') },
    ]);

  const confirmarFinalizar = () =>
    Alert.alert('Finalizar viaje', '¿El ride ha llegado al destino?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Finalizar', onPress: () => cambiarEstado('completado') },
    ]);

  if (!ride) return <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />;

  return (
    <View style={styles.container}>
      {/* Header del ride */}
      <View style={styles.rideHeader}>
        <View style={styles.rideRuta}>
          <Text style={styles.rideOrigen} numberOfLines={1}>{ride.origenNombre}</Text>
          <Text style={styles.rutaFlecha}>→</Text>
          <Text style={styles.rideDestino} numberOfLines={1}>{ride.destinoNombre}</Text>
        </View>
        <View style={[styles.estadoBadge, styles[`estado_${ride.estado}` as keyof typeof styles] as object]}>
          <Text style={styles.estadoText}>{ride.estado.replace(/_/g, ' ')}</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['solicitudes', 'mapa', 'sos'] as Tab[]).map((t) => (
          <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'solicitudes' ? '👥 Solicitudes' : t === 'mapa' ? '🗺️ Mapa' : '🚨 SOS'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Contenido por tab */}
      {tab === 'solicitudes' && (
        <View style={styles.tabContent}>
          {/* Acciones del ride */}
          <View style={styles.accionesRide}>
            {ride.estado === 'publicado' && (
              <TouchableOpacity
                style={styles.btnIniciar}
                onPress={confirmarIniciar}
                disabled={cambiando}
              >
                <Text style={styles.btnIniciarText}>
                  {cambiando ? 'Iniciando...' : '▶ Iniciar viaje'}
                </Text>
              </TouchableOpacity>
            )}
            {ride.estado === 'en_curso' && (
              <TouchableOpacity
                style={styles.btnFinalizar}
                onPress={confirmarFinalizar}
                disabled={cambiando}
              >
                <Text style={styles.btnFinalizarText}>
                  {cambiando ? 'Finalizando...' : '✓ Finalizar viaje'}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Lista de solicitudes */}
          {isLoading ? (
            <ActivityIndicator style={{ marginTop: 20 }} />
          ) : (
            <FlatList
              data={(solicitudes ?? []) as Record<string, unknown>[]}
              keyExtractor={(item) => String(item['id'])}
              renderItem={({ item }) => (
                <View style={styles.solicitudCard}>
                  <View style={styles.solicitudInfo}>
                    <View style={styles.solicitudAvatar}>
                      <Text style={styles.solicitudAvatarText}>
                        {String((item['pasajero'] as Record<string, string>)?.['full_name'] ?? '?').charAt(0)}
                      </Text>
                    </View>
                    <View>
                      <Text style={styles.solicitudNombre}>
                        {String((item['pasajero'] as Record<string, string>)?.['full_name'] ?? '')}
                      </Text>
                      <Text style={styles.solicitudMeta}>
                        {String(item['asientos'])} asiento(s)
                        {item['mensaje'] ? ` · "${String(item['mensaje'])}"` : ''}
                      </Text>
                      <View style={[
                        styles.solicitudEstadoBadge,
                        item['estado'] === 'aceptada' && styles.estadoAceptada,
                        item['estado'] === 'rechazada' && styles.estadoRechazada,
                      ]}>
                        <Text style={styles.solicitudEstadoText}>{String(item['estado'])}</Text>
                      </View>
                      {/* Botón WhatsApp para solicitudes aceptadas */}
                      {item['estado'] === 'aceptada' &&
                        (item['pasajero'] as Record<string, unknown>)?.['phone'] && (
                        <TouchableOpacity
                          style={styles.btnWa}
                          onPress={() => {
                            const tel = String(
                              (item['pasajero'] as Record<string, string>)?.['phone'] ?? ''
                            ).replace(/\D/g, '');
                            Linking.openURL(`https://wa.me/${tel}?text=Hola, soy tu conductor en poolsar 🚗`);
                          }}
                        >
                          <Text style={styles.btnWaText}>💬 WhatsApp</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  {item['estado'] === 'pendiente' && (
                    <View style={styles.solicitudAcciones}>
                      <TouchableOpacity
                        style={styles.btnAceptar}
                        onPress={() => responder({ id: String(item['id']), estado: 'aceptada' })}
                        disabled={respondiendo}
                      >
                        <Text style={styles.btnAceptarText}>✓</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.btnRechazar}
                        onPress={() => responder({ id: String(item['id']), estado: 'rechazada' })}
                        disabled={respondiendo}
                      >
                        <Text style={styles.btnRechazarText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {item['estado'] === 'aceptada' && (
                    <View style={styles.aceptadaAcciones}>
                      <View style={styles.pinBox}>
                        <Text style={styles.pinLabel}>PIN</Text>
                        <Text style={styles.pinValue}>{ride.pinVerificacion}</Text>
                      </View>
                      {/* WhatsApp al pasajero aceptado */}
                      {(item['pasajero'] as Record<string, Record<string, string>>)?.['users']?.['phone'] && (
                        <TouchableOpacity
                          style={styles.btnWhatsapp}
                          onPress={() => {
                            const tel = String(
                              (item['pasajero'] as Record<string, Record<string, string>>)
                                ?.['users']?.['phone'] ?? ''
                            ).replace(/\D/g, '');
                            Linking.openURL(`https://wa.me/${tel}?text=Hola, soy tu conductor en el ride de hoy 👋`);
                          }}
                        >
                          <Text style={styles.btnWhatsappText}>💬</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>
              )}
              ListEmptyComponent={
                <Text style={styles.emptyText}>Aún no hay solicitudes para este ride.</Text>
              }
            />
          )}
        </View>
      )}

      {tab === 'mapa' && ride.estado !== 'publicado' && (
        <MapaRide
          rideId={rideId!}
          origenLat={Number(ride.origenLat)}
          origenLng={Number(ride.origenLng)}
          destinoLat={Number(ride.destinoLat)}
          destinoLng={Number(ride.destinoLng)}
          rutaPolilinea={ride.rutaPolilinea ?? undefined}
        />
      )}

      {tab === 'mapa' && ride.estado === 'publicado' && (
        <View style={styles.center}>
          <Text style={styles.emptyText}>El mapa en vivo se activa al iniciar el viaje.</Text>
        </View>
      )}

      {tab === 'sos' && (
        <SosPantalla rideId={rideId} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#F9FAFB' },
  rideHeader: {
    backgroundColor: '#fff', padding: 16,
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  rideRuta:           { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  rideOrigen:         { flex: 1, fontSize: 14, fontWeight: '600', color: '#111827' },
  rutaFlecha:         { color: '#9CA3AF', fontSize: 16 },
  rideDestino:        { flex: 1, fontSize: 14, fontWeight: '600', color: '#111827' },
  estadoBadge:        { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: '#F3F4F6' },
  estadoText:         { fontSize: 11, fontWeight: '600', color: '#374151', textTransform: 'capitalize' },
  estado_en_curso:    { backgroundColor: '#D1FAE5' },
  estado_completado:  { backgroundColor: '#DBEAFE' },
  tabs: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  tab:                { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive:          { borderBottomWidth: 2, borderBottomColor: '#111827' },
  tabText:            { fontSize: 13, color: '#9CA3AF', fontWeight: '500' },
  tabTextActive:      { color: '#111827' },
  tabContent:         { flex: 1 },
  accionesRide: {
    padding: 12, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  btnIniciar: {
    backgroundColor: '#059669', borderRadius: 10,
    padding: 14, alignItems: 'center',
  },
  btnIniciarText:     { color: '#fff', fontWeight: '700', fontSize: 15 },
  btnFinalizar: {
    backgroundColor: '#2563EB', borderRadius: 10,
    padding: 14, alignItems: 'center',
  },
  btnFinalizarText:   { color: '#fff', fontWeight: '700', fontSize: 15 },
  solicitudCard: {
    backgroundColor: '#fff', margin: 12, marginBottom: 0,
    borderRadius: 12, padding: 14, borderWidth: 1, borderColor: '#E5E7EB',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  solicitudInfo:      { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  solicitudAvatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center',
  },
  solicitudAvatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  solicitudNombre:    { fontSize: 15, fontWeight: '600', color: '#111827' },
  solicitudMeta:      { fontSize: 13, color: '#6B7280', marginTop: 2 },
  solicitudEstadoBadge: { marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#F3F4F6', alignSelf: 'flex-start' },
  solicitudEstadoText:  { fontSize: 11, color: '#374151', textTransform: 'capitalize' },
  estadoAceptada:     { backgroundColor: '#D1FAE5' },
  btnWa: {
    backgroundColor: '#25D366', borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 5,
    marginTop: 6, alignSelf: 'flex-start',
  },
  btnWaText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  estadoRechazada:    { backgroundColor: '#FEE2E2' },
  solicitudAcciones:  { flexDirection: 'row', gap: 8 },
  btnAceptar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#059669', alignItems: 'center', justifyContent: 'center',
  },
  btnAceptarText:     { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  btnRechazar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center',
  },
  btnRechazarText:    { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  pinBox: {
    alignItems: 'center', backgroundColor: '#FEF3C7',
    borderRadius: 10, padding: 8, minWidth: 60,
  },
  pinLabel:           { fontSize: 10, color: '#92400E', fontWeight: '600' },
  pinValue:           { fontSize: 22, fontWeight: 'bold', color: '#92400E', fontFamily: 'monospace' },
  aceptadaAcciones:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btnWhatsapp: {
    backgroundColor: '#25D366', borderRadius: 10,
    width: 40, height: 40, alignItems: 'center', justifyContent: 'center',
  },
  btnWhatsappText:    { fontSize: 18 },
  center:             { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyText:          { color: '#9CA3AF', fontSize: 14, textAlign: 'center', marginTop: 20 },
});

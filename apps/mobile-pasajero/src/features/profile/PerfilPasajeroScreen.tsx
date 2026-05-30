// =============================================================================
// poolsar v0.1.0 — App Pasajero: Pantalla Perfil
// apps/mobile-pasajero/src/features/profile/PerfilPasajeroScreen.tsx
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router }                   from 'expo-router';
import { useAuthStore }             from '../../store/auth.store';
import { usersService }             from '../../services/api.service';

export default function PerfilPasajeroScreen() {
  const queryClient         = useQueryClient();
  const { logout }          = useAuthStore();
  const [seccion, setSeccion] = useState<'perfil' | 'contactos' | 'docs' | 'historial'>('perfil');

  const { data: perfil, isLoading } = useQuery({
    queryKey: ['perfil'],
    queryFn:  () => usersService.getMiPerfil(),
  });

  const { data: contactos } = useQuery({
    queryKey: ['contactos'],
    queryFn:  () => usersService.getContactos(),
    enabled:  seccion === 'contactos',
  });

  const handleLogout = () =>
    Alert.alert('Cerrar sesión', '¿Estás seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: () => logout().then(() => router.replace('/login')) },
    ]);

  if (isLoading) return <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />;

  const pasajero = perfil?.pasajeros;

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(perfil?.full_name ?? '?').charAt(0)}</Text>
        </View>
        <Text style={styles.nombre}>{perfil?.full_name}</Text>
        <Text style={styles.email}>{perfil?.email}</Text>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statVal}>★ {Number(pasajero?.rating_promedio ?? 0).toFixed(1)}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statVal}>{pasajero?.rides_completados_total ?? 0}</Text>
            <Text style={styles.statLabel}>Rides</Text>
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {(['perfil', 'contactos', 'docs', 'historial'] as const).map((s) => (
          <TouchableOpacity key={s} style={[styles.tab, seccion === s && styles.tabActive]} onPress={() => setSeccion(s)}>
            <Text style={styles.tabEmoji}>
              {s === 'perfil' ? '👤' : s === 'contactos' ? '🆘' : s === 'docs' ? '📄' : '🕐'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Perfil */}
      {seccion === 'perfil' && (
        <View style={styles.section}>
          <MenuItem label="Editar perfil"   onPress={() => router.push('/perfil/editar')} />
          <MenuItem label="Mis preferencias de viaje" onPress={() => Alert.alert("Próximamente", "Esta función estará disponible pronto.")} />
          <MenuItem label="Métodos de pago" onPress={() => Alert.alert("Próximamente", "Los métodos de pago estarán disponibles pronto.")} />
          <MenuItem label="Cerrar sesión"   onPress={handleLogout} danger />
        </View>
      )}

      {/* Contactos de emergencia */}
      {seccion === 'contactos' && (
        <View style={styles.section}>
          <View style={styles.infoBox}>
            <Text style={styles.infoBoxText}>
              🆘 Al activar el SOS, se notificará automáticamente a tu contacto principal.
            </Text>
          </View>
          <TouchableOpacity style={styles.btnAgregar} onPress={() => router.push('/contactos/nuevo')}>
            <Text style={styles.btnAgregarText}>+ Agregar contacto</Text>
          </TouchableOpacity>
          {(contactos ?? []).map((c: Record<string, unknown>) => (
            <View key={String(c['id'])} style={styles.contactoCard}>
              <View>
                <Text style={styles.contactoNombre}>{String(c['nombre'])}</Text>
                <Text style={styles.contactoMeta}>{String(c['relacion'])} · {String(c['telefono'])}</Text>
              </View>
              {c['es_principal'] && (
                <View style={styles.principalBadge}>
                  <Text style={styles.principalText}>Principal</Text>
                </View>
              )}
            </View>
          ))}
          {(contactos as unknown[])?.length === 0 && (
            <Text style={styles.emptyText}>No tienes contactos de emergencia registrados.</Text>
          )}
        </View>
      )}

      {/* Documentos */}
      {seccion === 'docs' && (
        <View style={styles.section}>
          <TouchableOpacity style={styles.btnAgregar} onPress={() => router.push('/documentos/nuevo')}>
            <Text style={styles.btnAgregarText}>+ Subir documento</Text>
          </TouchableOpacity>
          {(perfil?.documentos_identidad ?? []).map((doc: Record<string, string>) => (
            <View key={doc['id']} style={styles.docCard}>
              <Text style={styles.docTipo}>{doc['tipo']}</Text>
              <View style={[styles.estadoBadge, {
                backgroundColor: doc['estado'] === 'aprobado' ? '#D1FAE5' : doc['estado'] === 'rechazado' ? '#FEE2E2' : '#FEF3C7'
              }]}>
                <Text style={[styles.estadoText, {
                  color: doc['estado'] === 'aprobado' ? '#059669' : doc['estado'] === 'rechazado' ? '#DC2626' : '#D97706'
                }]}>{doc['estado']}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Historial */}
      {seccion === 'historial' && (
        <View style={styles.section}>
          <TouchableOpacity style={styles.btnAgregar} onPress={() => router.push('/historial')}>
            <Text style={styles.btnAgregarText}>Ver historial completo →</Text>
          </TouchableOpacity>
          <Text style={styles.emptyText}>Toca para ver todos tus rides.</Text>
        </View>
      )}
    </ScrollView>
  );
}

function MenuItem({ label, onPress, danger = false }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress}>
      <Text style={[styles.menuLabel, danger && styles.menuDanger]}>{label}</Text>
      <Text style={styles.menuChevron}>›</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#F9FAFB' },
  header:          { backgroundColor: '#1D4ED8', padding: 28, alignItems: 'center' },
  avatar: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#1E40AF', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  avatarText:      { color: '#fff', fontSize: 28, fontWeight: 'bold' },
  nombre:          { color: '#fff', fontSize: 20, fontWeight: '700' },
  email:           { color: '#BFDBFE', fontSize: 14, marginTop: 2 },
  statsRow:        { flexDirection: 'row', marginTop: 16, gap: 8 },
  stat:            { alignItems: 'center', flex: 1 },
  statVal:         { color: '#fff', fontSize: 18, fontWeight: '700' },
  statLabel:       { color: '#BFDBFE', fontSize: 11, marginTop: 2 },
  statDivider:     { width: 1, backgroundColor: '#3B82F6' },
  tabs: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  tab:             { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive:       { borderBottomWidth: 2, borderBottomColor: '#1D4ED8' },
  tabEmoji:        { fontSize: 20 },
  section:         { padding: 16 },
  menuItem: {
    backgroundColor: '#fff', padding: 16, marginBottom: 1,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  menuLabel:       { fontSize: 15, color: '#111827' },
  menuDanger:      { color: '#DC2626' },
  menuChevron:     { fontSize: 20, color: '#D1D5DB' },
  infoBox: {
    backgroundColor: '#EFF6FF', borderRadius: 10, padding: 12, marginBottom: 12,
  },
  infoBoxText:     { fontSize: 13, color: '#1D4ED8', lineHeight: 20 },
  btnAgregar: {
    backgroundColor: '#EFF6FF', borderRadius: 10, padding: 14,
    alignItems: 'center', marginBottom: 12,
  },
  btnAgregarText:  { color: '#1D4ED8', fontWeight: '600', fontSize: 14 },
  contactoCard: {
    backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 8,
    borderWidth: 1, borderColor: '#E5E7EB',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  contactoNombre:  { fontSize: 15, fontWeight: '600', color: '#111827' },
  contactoMeta:    { fontSize: 13, color: '#6B7280', marginTop: 2 },
  principalBadge:  { backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  principalText:   { fontSize: 12, color: '#1D4ED8', fontWeight: '600' },
  docCard: {
    backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 8,
    borderWidth: 1, borderColor: '#E5E7EB',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  docTipo:         { fontSize: 15, fontWeight: '500', color: '#111827', textTransform: 'capitalize' },
  estadoBadge:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  estadoText:      { fontSize: 12, fontWeight: '600' },
  emptyText:       { fontSize: 14, color: '#9CA3AF', textAlign: 'center', marginTop: 20, marginBottom: 12 },
});

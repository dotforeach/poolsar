// =============================================================================
// poolsar v0.1.0 — App Conductor: Pantalla Perfil
// Documentos KYC, vehículos, suscripción, contactos de emergencia.
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router }               from 'expo-router';
import { useAuthStore }         from '../../store/auth.store';
import { usersService, vehiclesService } from '../../services/api.service';
import type { Vehiculo }        from '@poolsar/types';

export default function PerfilConductorScreen() {
  const queryClient         = useQueryClient();
  const { logout }          = useAuthStore();
  const [seccion, setSeccion] = useState<'perfil' | 'vehiculos' | 'docs' | 'suscripcion'>('perfil');

  const { data: perfil, isLoading } = useQuery({
    queryKey: ['perfil'],
    queryFn:  () => usersService.getMiPerfil(),
  });

  const { data: vehiculos } = useQuery<Vehiculo[]>({
    queryKey: ['vehicles'],
    queryFn:  () => vehiclesService.getVehiculos() as Promise<Vehiculo[]>,
    enabled:  seccion === 'vehiculos',
  });

  const { mutate: toggleActivo } = useMutation({
    mutationFn: ({ id, activo }: { id: string; activo: boolean }) =>
      vehiclesService.toggleActivo(id, activo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vehicles'] }),
  });

  const handleLogout = () =>
    Alert.alert('Cerrar sesión', '¿Estás seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: () => logout().then(() => router.replace('/login')) },
    ]);

  if (isLoading) return <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />;

  const conductor = perfil?.conductores;
  const suscripcion = perfil?.suscripciones?.[0];

  return (
    <ScrollView style={styles.container}>
      {/* Avatar + nombre */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(perfil?.full_name ?? '?').charAt(0)}</Text>
        </View>
        <Text style={styles.nombre}>{perfil?.full_name}</Text>
        <Text style={styles.email}>{perfil?.email}</Text>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statVal}>★ {Number(conductor?.rating_promedio ?? 0).toFixed(1)}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statVal}>{Number(conductor?.driving_score ?? 0).toFixed(0)}</Text>
            <Text style={styles.statLabel}>Score manejo</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statVal}>{conductor?.rides_completados_total ?? 0}</Text>
            <Text style={styles.statLabel}>Rides</Text>
          </View>
        </View>
      </View>

      {/* Tabs de secciones */}
      <View style={styles.tabs}>
        {(['perfil', 'vehiculos', 'docs', 'suscripcion'] as const).map((s) => (
          <TouchableOpacity key={s} style={[styles.tab, seccion === s && styles.tabActive]} onPress={() => setSeccion(s)}>
            <Text style={[styles.tabText, seccion === s && styles.tabTextActive]}>
              {s === 'perfil' ? '👤' : s === 'vehiculos' ? '🚗' : s === 'docs' ? '📄' : '💳'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Perfil */}
      {seccion === 'perfil' && (
        <View style={styles.section}>
          <MenuItem label="Estado de verificación"     onPress={() => router.push('/verificacion')} />
          <MenuItem label="Mi resumen mensual"         onPress={() => router.push('/resumen')} />
          <MenuItem label="Editar perfil"              onPress={() => router.push('/perfil/editar')} />
          <MenuItem label="Contactos de emergencia"    onPress={() => router.push('/perfil/contactos')} />
          <MenuItem label="Verificación de antecedentes" onPress={() => {}} badge={conductor?.antecedentes_verificados ? '✓' : 'Pendiente'} />
          <MenuItem label="Cerrar sesión" onPress={handleLogout} danger />
        </View>
      )}

      {/* Vehículos */}
      {seccion === 'vehiculos' && (
        <View style={styles.section}>
          <TouchableOpacity style={styles.btnAgregar} onPress={() => router.push('/vehiculos/nuevo')}>
            <Text style={styles.btnAgregarText}>+ Agregar vehículo</Text>
          </TouchableOpacity>
          {(vehiculos ?? []).map((v) => (
            <View key={v.id} style={styles.vehiculoCard}>
              <View style={styles.vehiculoInfo}>
                <Text style={styles.vehiculoPlaca}>{v.placa}</Text>
                <Text style={styles.vehiculoDescripcion}>{v.marca} {v.modelo} {v.anio} · {v.color}</Text>
                <View style={styles.vehiculoEstados}>
                  <EstadoBadge label="SOAT" estado={v.soatEstado} />
                  <EstadoBadge label="Rev. Técnica" estado={v.revisionTecnicaEstado} />
                  <EstadoBadge label={v.verificado ? 'Verificado' : 'Sin verificar'} estado={v.verificado ? 'aprobado' : 'pendiente'} />
                </View>
              </View>
              <TouchableOpacity
                style={[styles.toggleActivo, v.activo && styles.toggleActivoOn]}
                onPress={() => toggleActivo({ id: v.id, activo: !v.activo })}
              >
                <Text style={styles.toggleActivoText}>{v.activo ? 'Activo' : 'Inactivo'}</Text>
              </TouchableOpacity>
            </View>
          ))}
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
              <EstadoBadge label={doc['estado']} estado={doc['estado'] as 'aprobado' | 'pendiente' | 'rechazado'} />
            </View>
          ))}
        </View>
      )}

      {/* Suscripción */}
      {seccion === 'suscripcion' && (
        <View style={styles.section}>
          {suscripcion ? (
            <View style={styles.suscripcionCard}>
              {/* Plan actual */}
              <View style={styles.planRow}>
                <Text style={styles.planLabel}>Plan actual</Text>
                <Text style={styles.planNombre}>
                  {String(suscripcion?.plan_tipo ?? 'free').charAt(0).toUpperCase()
                    + String(suscripcion?.plan_tipo ?? 'free').slice(1)}
                </Text>
              </View>

              {/* Rides */}
              <View style={styles.ridesProgress}>
                <View style={styles.ridesHeader}>
                  <Text style={styles.ridesLabel}>Rides usados este mes</Text>
                  <Text style={styles.ridesValor}>
                    {suscripcion?.rides_usados ?? 0} / {(suscripcion?.rides_usados ?? 0) + (suscripcion?.rides_disponibles ?? 8)}
                  </Text>
                </View>
                <View style={styles.ridesBarra}>
                  <View style={[styles.ridesRelleno, {
                    width: `${Math.min(
                      ((suscripcion?.rides_usados ?? 0) /
                        Math.max((suscripcion?.rides_usados ?? 0) + (suscripcion?.rides_disponibles ?? 8), 1)) * 100,
                      100
                    )}%`,
                  }]} />
                </View>
              </View>

              <Text style={styles.suscripcionVence}>
                Período: {suscripcion?.periodo_inicio
                  ? new Date(suscripcion.periodo_inicio).toLocaleDateString('es')
                  : '—'} →{' '}
                {suscripcion?.periodo_fin
                  ? new Date(suscripcion.periodo_fin).toLocaleDateString('es')
                  : '—'}
              </Text>

              {/* Ver resumen completo */}
              <TouchableOpacity
                style={styles.btnVerResumen}
                onPress={() => router.push('/resumen')}
              >
                <Text style={styles.btnVerResumenText}>Ver resumen completo y mejorar plan →</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.suscripcionCard}>
              <Text style={styles.sinSuscripcion}>Cargando tu plan...</Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

function MenuItem({ label, onPress, badge, danger = false }: {
  label: string; onPress: () => void; badge?: string; danger?: boolean;
}) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress}>
      <Text style={[styles.menuLabel, danger && styles.menuDanger]}>{label}</Text>
      {badge && <Text style={styles.menuBadge}>{badge}</Text>}
      {!badge && <Text style={styles.menuChevron}>›</Text>}
    </TouchableOpacity>
  );
}

function EstadoBadge({ label, estado }: { label: string; estado: string }) {
  const color = estado === 'aprobado' ? '#059669' : estado === 'rechazado' ? '#DC2626' : '#D97706';
  const bg    = estado === 'aprobado' ? '#D1FAE5' : estado === 'rechazado' ? '#FEE2E2' : '#FEF3C7';
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container:         { flex: 1, backgroundColor: '#F9FAFB' },
  header:            { backgroundColor: '#111827', padding: 28, alignItems: 'center' },
  avatar: {
    width: 72, height: 72, borderRadius: 36,
    backgroundColor: '#374151', alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  avatarText:        { color: '#fff', fontSize: 28, fontWeight: 'bold' },
  nombre:            { color: '#fff', fontSize: 20, fontWeight: '700' },
  email:             { color: '#9CA3AF', fontSize: 14, marginTop: 2 },
  statsRow:          { flexDirection: 'row', marginTop: 16, gap: 8 },
  stat:              { alignItems: 'center', flex: 1 },
  statVal:           { color: '#fff', fontSize: 18, fontWeight: '700' },
  statLabel:         { color: '#9CA3AF', fontSize: 11, marginTop: 2 },
  statDivider:       { width: 1, backgroundColor: '#374151' },
  tabs: {
    flexDirection: 'row', backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  tab:               { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive:         { borderBottomWidth: 2, borderBottomColor: '#111827' },
  tabText:           { fontSize: 20 },
  tabTextActive:     { opacity: 1 },
  section:           { padding: 16 },
  menuItem: {
    backgroundColor: '#fff', padding: 16, marginBottom: 1,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  menuLabel:         { fontSize: 15, color: '#111827' },
  menuDanger:        { color: '#DC2626' },
  menuBadge:         { fontSize: 13, color: '#6B7280' },
  menuChevron:       { fontSize: 20, color: '#D1D5DB' },
  btnAgregar: {
    backgroundColor: '#EFF6FF', borderRadius: 10, padding: 14,
    alignItems: 'center', marginBottom: 12,
  },
  btnAgregarText:    { color: '#1D4ED8', fontWeight: '600', fontSize: 14 },
  vehiculoCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10,
    borderWidth: 1, borderColor: '#E5E7EB',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  vehiculoInfo:      { flex: 1 },
  vehiculoPlaca:     { fontSize: 18, fontWeight: 'bold', fontFamily: 'monospace', color: '#111827' },
  vehiculoDescripcion: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  vehiculoEstados:   { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  toggleActivo: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8,
    backgroundColor: '#F3F4F6', marginLeft: 10,
  },
  toggleActivoOn:    { backgroundColor: '#D1FAE5' },
  toggleActivoText:  { fontSize: 12, fontWeight: '600', color: '#374151' },
  badge:             { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText:         { fontSize: 11, fontWeight: '600' },
  docCard: {
    backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 8,
    borderWidth: 1, borderColor: '#E5E7EB',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  docTipo:           { fontSize: 15, fontWeight: '500', color: '#111827', textTransform: 'capitalize' },
  suscripcionCard: {
    backgroundColor: '#fff', borderRadius: 14, padding: 20,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  suscripcionTitulo: { fontSize: 14, color: '#6B7280', marginBottom: 4 },
  planRow:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  planLabel:         { fontSize: 13, color: '#6B7280' },
  planNombre:        { fontSize: 18, fontWeight: '800', color: '#111827' },
  btnVerResumen: {
    backgroundColor: '#111827', borderRadius: 12,
    paddingVertical: 12, alignItems: 'center', marginTop: 12,
  },
  btnVerResumenText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  suscripcionPrecio: { fontSize: 28, fontWeight: '800', color: '#111827', marginBottom: 16 },
  ridesProgress:     { marginBottom: 12 },
  ridesHeader:       { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  ridesLabel:        { fontSize: 13, color: '#6B7280' },
  ridesValor:        { fontSize: 13, fontWeight: '600', color: '#111827' },
  ridesBarra:        { height: 8, backgroundColor: '#F3F4F6', borderRadius: 4, overflow: 'hidden' },
  ridesRelleno:      { height: '100%', backgroundColor: '#111827', borderRadius: 4 },
  suscripcionVence:  { fontSize: 13, color: '#6B7280' },
  suscripcionNota:   { fontSize: 12, color: '#9CA3AF', marginTop: 6 },
  sinSuscripcion:    { fontSize: 15, color: '#374151', textAlign: 'center', marginBottom: 16 },
  btnSuscribirse: {
    backgroundColor: '#111827', borderRadius: 12,
    padding: 16, alignItems: 'center',
  },
  btnSuscribirseText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});

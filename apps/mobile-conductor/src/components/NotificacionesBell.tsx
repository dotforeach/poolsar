// =============================================================================
// poolsar v0.2.0 — Componente NotificacionesBell
// Campana con badge de no leídas. Se coloca en el header de los tabs.
// Al tocar muestra un dropdown con las últimas notificaciones.
// apps/mobile-conductor/src/components/NotificacionesBell.tsx
// apps/mobile-pasajero/src/components/NotificacionesBell.tsx
// =============================================================================
import React, { useState } from 'react';
import {
  TouchableOpacity, View, Text, Modal,
  FlatList, StyleSheet, Pressable,
} from 'react-native';
import { router }                 from 'expo-router';
import { useNotificaciones }      from '../hooks/useNotificaciones';
import { tiempoRelativo }         from '@poolsar/utils';
import type { Notificacion }      from '../hooks/useNotificaciones';

const TIPO_EMOJI: Record<string, string> = {
  ride_solicitud:      '🚗',
  calificacion_recibida: '⭐',
  documento_vence:     '📄',
  sos_activado:        '🚨',
};

export function NotificacionesBell() {
  const { notificaciones, noLeidas, marcarLeida, marcarTodasLeidas } = useNotificaciones();
  const [abierto, setAbierto] = useState(false);

  const handleNotificacion = async (n: Notificacion) => {
    await marcarLeida(n.id);
    setAbierto(false);

    // Navegar según el tipo de notificación
    if (n.tipo === 'ride_solicitud' && n.datos?.['ride_id']) {
      router.push(`/rides/${n.datos['ride_id']}`);
    } else if (n.tipo === 'calificacion_recibida' && n.datos?.['ride_id']) {
      router.push(`/rides/${n.datos['ride_id']}`);
    }
  };

  return (
    <>
      {/* Botón campana */}
      <TouchableOpacity onPress={() => setAbierto(true)} style={s.boton}>
        <Text style={s.emoji}>🔔</Text>
        {noLeidas > 0 && (
          <View style={s.badge}>
            <Text style={s.badgeText}>{noLeidas > 9 ? '9+' : noLeidas}</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Modal de notificaciones */}
      <Modal
        visible={abierto}
        transparent
        animationType="fade"
        onRequestClose={() => setAbierto(false)}
      >
        <Pressable style={s.overlay} onPress={() => setAbierto(false)}>
          <Pressable style={s.panel} onPress={(e) => e.stopPropagation()}>
            {/* Header */}
            <View style={s.panelHeader}>
              <Text style={s.panelTitulo}>Notificaciones</Text>
              {noLeidas > 0 && (
                <TouchableOpacity onPress={marcarTodasLeidas}>
                  <Text style={s.marcarTodas}>Marcar todas leídas</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Lista */}
            <FlatList
              data={notificaciones}
              keyExtractor={(n) => n.id}
              style={s.lista}
              ListEmptyComponent={
                <View style={s.vacio}>
                  <Text style={s.vacioText}>Sin notificaciones 🎉</Text>
                </View>
              }
              renderItem={({ item: n }) => (
                <TouchableOpacity
                  style={[s.item, !n.leida && s.itemNoLeido]}
                  onPress={() => handleNotificacion(n)}
                  activeOpacity={0.75}
                >
                  <Text style={s.itemEmoji}>
                    {TIPO_EMOJI[n.tipo] ?? '📢'}
                  </Text>
                  <View style={s.itemContenido}>
                    <Text style={[s.itemTitulo, !n.leida && s.itemTituloNL]}>
                      {n.titulo}
                    </Text>
                    <Text style={s.itemCuerpo} numberOfLines={2}>
                      {n.cuerpo}
                    </Text>
                    <Text style={s.itemFecha}>
                      {tiempoRelativo(n.creada_en)}
                    </Text>
                  </View>
                  {!n.leida && <View style={s.puntito} />}
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => <View style={s.sep} />}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  boton:        { position: 'relative', padding: 8 },
  emoji:        { fontSize: 22 },
  badge: {
    position: 'absolute', top: 4, right: 4,
    minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText:    { color: '#fff', fontSize: 9, fontWeight: '800' },
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'flex-start', alignItems: 'flex-end',
  },
  panel: {
    backgroundColor: '#fff', borderRadius: 16, marginTop: 56, marginRight: 8,
    width: 320, maxHeight: 480,
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12, shadowRadius: 20, elevation: 10,
    overflow: 'hidden',
  },
  panelHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  panelTitulo:  { fontSize: 15, fontWeight: '700', color: '#111827' },
  marcarTodas:  { fontSize: 12, color: '#6366F1', fontWeight: '500' },
  lista:        { maxHeight: 400 },
  item: {
    flexDirection: 'row', alignItems: 'flex-start',
    paddingHorizontal: 16, paddingVertical: 12, gap: 10,
  },
  itemNoLeido:  { backgroundColor: '#F5F3FF' },
  itemEmoji:    { fontSize: 22, marginTop: 2 },
  itemContenido:{ flex: 1 },
  itemTitulo:   { fontSize: 13, fontWeight: '500', color: '#374151' },
  itemTituloNL: { fontWeight: '700', color: '#111827' },
  itemCuerpo:   { fontSize: 12, color: '#6B7280', marginTop: 2, lineHeight: 17 },
  itemFecha:    { fontSize: 11, color: '#9CA3AF', marginTop: 4 },
  puntito: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#6366F1', marginTop: 6, flexShrink: 0,
  },
  sep:          { height: 1, backgroundColor: '#F9FAFB', marginLeft: 58 },
  vacio: {
    paddingVertical: 32, alignItems: 'center',
  },
  vacioText:    { color: '#9CA3AF', fontSize: 14 },
});

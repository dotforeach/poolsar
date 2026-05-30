// =============================================================================
// poolsar v0.2.0 — Modal de Calificación Post-Ride
// Usado por conductor (califica pasajeros) y pasajero (califica conductor).
// Se muestra automáticamente al detectar un ride completado con calificación pendiente.
// apps/mobile-conductor/src/features/calificaciones/CalificacionModal.tsx
// apps/mobile-pasajero/src/features/calificaciones/CalificacionModal.tsx
// (mismo componente, mismo código)
// =============================================================================
import React, { useState } from 'react';
import {
  Modal, View, Text, TouchableOpacity,
  TextInput, StyleSheet, ActivityIndicator,
  Animated,
} from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../services/api.service';

interface CalificacionModalProps {
  visible:      boolean;
  rideId:       string;
  evaluadoId:   string;   // public.users.id de quien recibe la calificación
  evaluadoNombre: string;
  esCondutor:   boolean;  // true → el evaluador es conductor, false → es pasajero
  onClose:      () => void;
}

export function CalificacionModal({
  visible, rideId, evaluadoId, evaluadoNombre, esCondutor, onClose,
}: CalificacionModalProps) {
  const queryClient           = useQueryClient();
  const [puntuacion, setPuntuacion] = useState(0);
  const [comentario, setComentario] = useState('');
  const [hovering,   setHovering]   = useState(0);

  const { mutate: calificar, isPending } = useMutation({
    mutationFn: () => apiClient.post('/calificaciones', {
      rideId,
      evaluadoId,
      puntuacion,
      comentario: comentario.trim() || undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['calificaciones-pendientes'] });
      queryClient.invalidateQueries({ queryKey: ['rides', 'mis-rides'] });
      onClose();
    },
  });

  const estrellasLabel = ['', 'Muy malo', 'Malo', 'Regular', 'Bueno', 'Excelente'];
  const estrellaColor  = (idx: number) => (idx <= (hovering || puntuacion)) ? '#F59E0B' : '#E5E7EB';

  const handleCerrar = () => {
    // Permitir cerrar sin calificar (lo pueden hacer después)
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent presentationStyle="overFullScreen">
      <View style={s.overlay}>
        <View style={s.card}>
          {/* Header */}
          <View style={s.header}>
            <Text style={s.titulo}>¿Cómo estuvo el viaje?</Text>
            <Text style={s.subtitulo}>
              {esCondutor
                ? `Califica a ${evaluadoNombre} como pasajero`
                : `Califica al conductor ${evaluadoNombre}`}
            </Text>
          </View>

          {/* Estrellas */}
          <View style={s.estrellas}>
            {[1, 2, 3, 4, 5].map((i) => (
              <TouchableOpacity
                key={i}
                onPress={() => setPuntuacion(i)}
                onPressIn={() => setHovering(i)}
                onPressOut={() => setHovering(0)}
                activeOpacity={0.7}
                style={s.estrella}
              >
                <Text style={[s.estrellaTexto, { color: estrellaColor(i) }]}>★</Text>
              </TouchableOpacity>
            ))}
          </View>

          {puntuacion > 0 && (
            <Text style={s.etiqueta}>{estrellasLabel[puntuacion]}</Text>
          )}

          {/* Comentario opcional */}
          {puntuacion > 0 && (
            <TextInput
              style={s.comentario}
              value={comentario}
              onChangeText={setComentario}
              placeholder="Comentario opcional (máximo 200 caracteres)"
              placeholderTextColor="#9CA3AF"
              multiline
              maxLength={200}
              numberOfLines={3}
            />
          )}

          {/* Acciones */}
          <View style={s.acciones}>
            <TouchableOpacity style={s.btnOmitir} onPress={handleCerrar}>
              <Text style={s.btnOmitirText}>Ahora no</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.btnCalificar, (puntuacion === 0 || isPending) && s.btnDisabled]}
              onPress={() => calificar()}
              disabled={puntuacion === 0 || isPending}
            >
              {isPending
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={s.btnCalificarText}>Enviar calificación</Text>
              }
            </TouchableOpacity>
          </View>

          {/* Beneficio */}
          <Text style={s.nota}>
            Las calificaciones ayudan a mantener la comunidad segura 🛡️
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 28,
    paddingBottom: 40,
  },
  header:    { alignItems: 'center', marginBottom: 24 },
  titulo:    { fontSize: 20, fontWeight: '800', color: '#111827', textAlign: 'center' },
  subtitulo: { fontSize: 14, color: '#6B7280', marginTop: 6, textAlign: 'center' },
  estrellas: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 12 },
  estrella:  { padding: 4 },
  estrellaTexto: { fontSize: 44 },
  etiqueta:  { textAlign: 'center', fontSize: 16, fontWeight: '600', color: '#374151', marginBottom: 16 },
  comentario: {
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12,
    padding: 12, fontSize: 14, color: '#111827',
    backgroundColor: '#F9FAFB', textAlignVertical: 'top',
    marginBottom: 20, minHeight: 80,
  },
  acciones:         { flexDirection: 'row', gap: 12, marginTop: 4 },
  btnOmitir: {
    flex: 1, borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 12, padding: 14, alignItems: 'center',
  },
  btnOmitirText:    { color: '#6B7280', fontSize: 14, fontWeight: '500' },
  btnCalificar: {
    flex: 2, backgroundColor: '#111827',
    borderRadius: 12, padding: 14, alignItems: 'center',
  },
  btnCalificarText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  btnDisabled:      { opacity: 0.4 },
  nota: {
    textAlign: 'center', fontSize: 12, color: '#9CA3AF', marginTop: 16,
  },
});

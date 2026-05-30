// =============================================================================
// poolsar v0.2.0 — Pantalla Nuevo Contacto de Emergencia
// Permite al usuario agregar un contacto que recibirá el SMS cuando active SOS.
// apps/mobile-pasajero/src/features/profile/NuevoContactoScreen.tsx
// apps/mobile-conductor/src/features/profile/NuevoContactoScreen.tsx
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { router }          from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient }       from '../../services/api.service';
import { esTelefonoValido } from '@poolsar/utils';

const RELACIONES = ['Padre', 'Madre', 'Esposo/a', 'Hermano/a', 'Amigo/a', 'Otro'];

export default function NuevoContactoScreen() {
  const queryClient = useQueryClient();
  const [nombre,    setNombre]    = useState('');
  const [telefono,  setTelefono]  = useState('');
  const [relacion,  setRelacion]  = useState('');
  const [esPrincipal, setEsPrincipal] = useState(true);

  const { mutate: guardar, isPending } = useMutation({
    mutationFn: () => apiClient.post('/users/me/contactos-emergencia', {
      nombre:     nombre.trim(),
      telefono:   telefono.trim(),
      relacion:   relacion || 'Otro',
      esPrincipal,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
      queryClient.invalidateQueries({ queryKey: ['contactos'] });
      Alert.alert('✓ Contacto agregado', `${nombre.trim()} será notificado en caso de emergencia.`, [
        { text: 'OK', onPress: () => router.back() },
      ]);
    },
    onError: (err) => {
      Alert.alert('Error', String(err instanceof Error ? err.message : 'No se pudo guardar.'));
    },
  });

  const handleGuardar = () => {
    if (!nombre.trim()) {
      Alert.alert('Nombre requerido', 'Ingresa el nombre del contacto.'); return;
    }
    if (!esTelefonoValido(telefono)) {
      Alert.alert('Teléfono inválido', 'Ingresa un número de teléfono válido con código de país (+502...).'); return;
    }
    guardar();
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <Text style={s.titulo}>Nuevo contacto de emergencia</Text>
      <Text style={s.subtitulo}>
        Esta persona recibirá un SMS con tu ubicación cuando actives el botón SOS.
      </Text>

      {/* Aviso de importancia */}
      <View style={s.aviso}>
        <Text style={s.avisoText}>
          🚨 Asegúrate de que el número sea correcto e incluya el código de país. Ej: +50212345678
        </Text>
      </View>

      <View style={s.campo}>
        <Text style={s.label}>Nombre completo *</Text>
        <TextInput
          style={s.input}
          value={nombre}
          onChangeText={setNombre}
          placeholder="María López"
          placeholderTextColor="#9CA3AF"
          maxLength={100}
        />
      </View>

      <View style={s.campo}>
        <Text style={s.label}>Teléfono con código de país *</Text>
        <TextInput
          style={s.input}
          value={telefono}
          onChangeText={setTelefono}
          placeholder="+50212345678"
          placeholderTextColor="#9CA3AF"
          keyboardType="phone-pad"
          maxLength={20}
        />
      </View>

      <View style={s.campo}>
        <Text style={s.label}>Relación</Text>
        <View style={s.relacionGrid}>
          {RELACIONES.map((r) => (
            <TouchableOpacity
              key={r}
              style={[s.relacionPill, relacion === r && s.relacionPillActivo]}
              onPress={() => setRelacion(r)}
            >
              <Text style={[s.relacionText, relacion === r && s.relacionTextActivo]}>{r}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Principal toggle */}
      <TouchableOpacity
        style={s.principalRow}
        onPress={() => setEsPrincipal((v) => !v)}
        activeOpacity={0.7}
      >
        <View style={[s.toggle, esPrincipal && s.toggleOn]}>
          <View style={[s.toggleCircle, esPrincipal && s.toggleCircleOn]} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.principalLabel}>Contacto principal</Text>
          <Text style={s.principalHint}>Este contacto recibe el SMS primero en una emergencia.</Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={[s.btn, isPending && s.btnDisabled]}
        onPress={handleGuardar}
        disabled={isPending}
      >
        {isPending
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.btnText}>Guardar contacto</Text>
        }
      </TouchableOpacity>

      <TouchableOpacity style={s.btnCancelar} onPress={() => router.back()}>
        <Text style={s.btnCancelarText}>Cancelar</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#fff' },
  content:    { padding: 24, paddingBottom: 40 },
  titulo:     { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 6 },
  subtitulo:  { fontSize: 14, color: '#6B7280', lineHeight: 21, marginBottom: 16 },
  aviso: {
    backgroundColor: '#FEF3C7', borderRadius: 12,
    padding: 12, marginBottom: 24,
    borderWidth: 1, borderColor: '#FDE68A',
  },
  avisoText:  { fontSize: 13, color: '#92400E', lineHeight: 19 },
  campo:      { marginBottom: 20 },
  label:      { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12,
    padding: 14, fontSize: 15, color: '#111827', backgroundColor: '#F9FAFB',
  },
  relacionGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  relacionPill: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB',
    backgroundColor: '#fff',
  },
  relacionPillActivo: { backgroundColor: '#111827', borderColor: '#111827' },
  relacionText:       { fontSize: 13, color: '#6B7280', fontWeight: '500' },
  relacionTextActivo: { color: '#fff' },
  principalRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#F9FAFB', borderRadius: 14,
    padding: 14, marginBottom: 24,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  toggle: {
    width: 44, height: 26, borderRadius: 13,
    backgroundColor: '#E5E7EB', justifyContent: 'center', padding: 2,
  },
  toggleOn:         { backgroundColor: '#111827' },
  toggleCircle: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: '#fff', alignSelf: 'flex-start',
  },
  toggleCircleOn:   { alignSelf: 'flex-end' },
  principalLabel:   { fontSize: 14, fontWeight: '600', color: '#111827' },
  principalHint:    { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  btn: {
    backgroundColor: '#111827', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center',
  },
  btnDisabled:      { opacity: 0.5 },
  btnText:          { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnCancelar:      { alignItems: 'center', paddingVertical: 14 },
  btnCancelarText:  { color: '#6B7280', fontSize: 15 },
});

// =============================================================================
// poolsar v0.2.0 — Pantalla Editar Perfil
// Permite al usuario actualizar nombre, teléfono y fecha de nacimiento.
// Compartida por conductor y pasajero.
// apps/mobile-conductor/src/features/profile/EditarPerfilScreen.tsx
// apps/mobile-pasajero/src/features/profile/EditarPerfilScreen.tsx
// =============================================================================
import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../services/api.service';

interface Perfil {
  full_name: string;
  phone: string | null;
  date_of_birth: string | null;
  email: string;
}

export default function EditarPerfilScreen() {
  const queryClient = useQueryClient();

  const { data: perfil, isLoading } = useQuery<Record<string, unknown>>({
    queryKey: ['perfil'],
    queryFn: () => apiClient.get('/users/me'),
  });

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');

  // Poblar campos cuando carga el perfil
  useEffect(() => {
    if (perfil) {
      setFullName(String(perfil['full_name'] ?? ''));
      setPhone(String(perfil['phone'] ?? ''));
      setDateOfBirth(String(perfil['date_of_birth'] ?? ''));
    }
  }, [perfil]);

  const { mutate: guardar, isPending } = useMutation({
    mutationFn: () => apiClient.patch('/users/me', {
      fullName: fullName.trim() || undefined,
      phone: phone.replace(/[\s\-\(\)]/g, '').trim() || undefined,
      dateOfBirth: dateOfBirth.trim() || undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
      Alert.alert('✓ Guardado', 'Tu perfil ha sido actualizado.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    },
    onError: (err) => {
      Alert.alert('Error', String(err instanceof Error ? err.message : 'No se pudo guardar.'));
    },
  });

  const formatearTelefono = (valor: string) => {
  // Solo dígitos y +
  const limpio = valor.replace(/[^\d+]/g, '');
  // Formato visual: +507 6000-0000
  if (limpio.startsWith('+507') && limpio.length > 4) {
    const numero = limpio.slice(4);
    if (numero.length <= 4) return `+507 ${numero}`;
    return `+507 ${numero.slice(0, 4)}-${numero.slice(4, 8)}`;
  }
  return limpio;
};

  if (isLoading) {
    return (
      <View style={s.centered}>
        <ActivityIndicator size="large" color="#111827" />
      </View>
    );
  }

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <Text style={s.titulo}>Editar perfil</Text>
      <Text style={s.subtitulo}>
        Tu email ({String(perfil?.['email'] ?? '')}) no puede cambiar.
      </Text>

      <View style={s.campo}>
        <Text style={s.label}>Nombre completo</Text>
        <TextInput
          style={s.input}
          value={fullName}
          onChangeText={setFullName}
          placeholder="Tu nombre completo"
          placeholderTextColor="#9CA3AF"
          maxLength={100}
        />
      </View>

      <View style={s.campo}>
        <Text style={s.label}>Teléfono</Text>
        <TextInput
          style={s.input}
          value={phone}
          onChangeText={(v) => setPhone(formatearTelefono(v))}
          placeholder="+507 6000 0000"
          placeholderTextColor="#9CA3AF"
          keyboardType="phone-pad"
          maxLength={20}
        />
        <Text style={s.hint}>Usado para contacto de emergencia, notificaciones y WhatsApp.</Text>
      </View>

      <View style={s.campo}>
        <Text style={s.label}>Fecha de nacimiento</Text>
        <TextInput
          style={s.input}
          value={dateOfBirth}
          onChangeText={setDateOfBirth}
          placeholder="YYYY-MM-DD (ej: 1990-05-15)"
          placeholderTextColor="#9CA3AF"
          maxLength={10}
        />
      </View>

      <TouchableOpacity
        style={[s.btn, isPending && s.btnDisabled]}
        onPress={() => guardar()}
        disabled={isPending}
      >
        {isPending
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.btnText}>Guardar cambios</Text>
        }
      </TouchableOpacity>

      <TouchableOpacity style={s.btnCancelar} onPress={() => router.back()}>
        <Text style={s.btnCancelarText}>Cancelar</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 24, paddingBottom: 40 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: 24, fontWeight: '800', color: '#111827', marginBottom: 6 },
  subtitulo: { fontSize: 13, color: '#9CA3AF', marginBottom: 28 },
  campo: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12,
    padding: 14, fontSize: 15, color: '#111827', backgroundColor: '#F9FAFB',
  },
  hint: { fontSize: 12, color: '#9CA3AF', marginTop: 5 },
  btn: {
    backgroundColor: '#111827', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center', marginTop: 8,
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnCancelar: { alignItems: 'center', paddingVertical: 14 },
  btnCancelarText: { color: '#6B7280', fontSize: 15 },
});

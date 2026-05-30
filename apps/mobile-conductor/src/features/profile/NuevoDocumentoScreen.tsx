// =============================================================================
// poolsar v0.2.0 — Pantalla Subir Documento de Identidad
// Permite al conductor subir DUI, pasaporte o licencia para verificación KYC.
// Las fotos se suben primero a MinIO y luego se registra la URL en la DB.
// apps/mobile-conductor/src/features/profile/NuevoDocumentoScreen.tsx
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, ScrollView,
} from 'react-native';
import { router }          from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient }       from '../../services/api.service';

type TipoDoc = 'dui' | 'pasaporte' | 'licencia_conducir';

const TIPOS: { value: TipoDoc; label: string; emoji: string }[] = [
  { value: 'dui',               label: 'DUI',                emoji: '🪪' },
  { value: 'pasaporte',         label: 'Pasaporte',          emoji: '📔' },
  { value: 'licencia_conducir', label: 'Licencia de conducir', emoji: '🪪' },
];

export default function NuevoDocumentoScreen() {
  const queryClient     = useQueryClient();
  const [tipo,          setTipo]         = useState<TipoDoc>('dui');
  const [numero,        setNumero]       = useState('');
  const [fechaVence,    setFechaVence]   = useState('');
  // En esta versión las URLs de foto son texto manual (para MVP).
  // En producción se integraría un image picker + upload a MinIO.
  const [urlFrente,     setUrlFrente]    = useState('');
  const [urlReverso,    setUrlReverso]   = useState('');

  const { mutate: subir, isPending } = useMutation({
    mutationFn: () => apiClient.post('/users/me/documentos', {
      tipo,
      numero:          numero.trim(),
      fechaVencimiento: fechaVence.trim() || undefined,
      urlFrente:       urlFrente.trim() || 'pendiente',
      urlReverso:      urlReverso.trim() || undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
      Alert.alert(
        '✓ Documento enviado',
        'Tu documento está en revisión. Te notificaremos cuando sea verificado (24–48 h).',
        [{ text: 'OK', onPress: () => router.back() }],
      );
    },
    onError: (err) => {
      Alert.alert('Error', String(err instanceof Error ? err.message : 'No se pudo enviar.'));
    },
  });

  const handleSubir = () => {
    if (!numero.trim()) {
      Alert.alert('Número requerido', 'Ingresa el número del documento.'); return;
    }
    subir();
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <Text style={s.titulo}>Subir documento</Text>
      <Text style={s.subtitulo}>
        Tu documento será revisado por nuestro equipo en 24–48 horas.
        Es necesario para obtener el badge de conductor verificado.
      </Text>

      {/* Tipo de documento */}
      <Text style={s.label}>Tipo de documento</Text>
      <View style={s.tiposRow}>
        {TIPOS.map((t) => (
          <TouchableOpacity
            key={t.value}
            style={[s.tipoPill, tipo === t.value && s.tipoPillActivo]}
            onPress={() => setTipo(t.value)}
          >
            <Text style={s.tipoEmoji}>{t.emoji}</Text>
            <Text style={[s.tipoLabel, tipo === t.value && s.tipoLabelActivo]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Número */}
      <View style={s.campo}>
        <Text style={s.label}>Número del documento *</Text>
        <TextInput
          style={s.input}
          value={numero}
          onChangeText={setNumero}
          placeholder={tipo === 'dui' ? '00000000-0' : tipo === 'pasaporte' ? 'A000000' : '00000000'}
          placeholderTextColor="#9CA3AF"
          autoCapitalize="characters"
          maxLength={20}
        />
      </View>

      {/* Fecha de vencimiento */}
      <View style={s.campo}>
        <Text style={s.label}>Fecha de vencimiento</Text>
        <TextInput
          style={s.input}
          value={fechaVence}
          onChangeText={setFechaVence}
          placeholder="YYYY-MM-DD (ej: 2027-05-15)"
          placeholderTextColor="#9CA3AF"
          maxLength={10}
        />
      </View>

      {/* Aviso de foto — MVP */}
      <View style={s.avisoBox}>
        <Text style={s.avisoTitulo}>📸 Fotos del documento</Text>
        <Text style={s.avisoTexto}>
          En la versión actual, el equipo de poolsar se comunicará contigo por WhatsApp
          para solicitar las fotos del documento. Próximamente podrás subirlas directamente desde aquí.
        </Text>
      </View>

      {/* Qué pasa después */}
      <View style={s.procesBox}>
        <Text style={s.procesTitulo}>¿Qué pasa después?</Text>
        {[
          'El equipo revisa tu documento en 24–48 horas.',
          'Recibirás una notificación cuando sea aprobado.',
          'Con el documento aprobado obtienes el badge ✓ Verificado.',
          'Los pasajeros pueden ver tu badge en los resultados de búsqueda.',
        ].map((item, i) => (
          <View key={i} style={s.procesItem}>
            <Text style={s.procesPunto}>{i + 1}</Text>
            <Text style={s.procesTexto}>{item}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={[s.btn, isPending && s.btnDisabled]}
        onPress={handleSubir}
        disabled={isPending}
      >
        {isPending
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.btnText}>Enviar para revisión</Text>
        }
      </TouchableOpacity>

      <TouchableOpacity style={s.btnCancelar} onPress={() => router.back()}>
        <Text style={s.btnCancelarText}>Cancelar</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#fff' },
  content:        { padding: 24, paddingBottom: 40 },
  titulo:         { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 6 },
  subtitulo:      { fontSize: 14, color: '#6B7280', lineHeight: 21, marginBottom: 24 },
  label:          { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  tiposRow:       { flexDirection: 'row', gap: 10, marginBottom: 24 },
  tipoPill: {
    flex: 1, alignItems: 'center', paddingVertical: 12,
    borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB', gap: 4,
  },
  tipoPillActivo:  { backgroundColor: '#111827', borderColor: '#111827' },
  tipoEmoji:       { fontSize: 22 },
  tipoLabel:       { fontSize: 11, fontWeight: '600', color: '#6B7280', textAlign: 'center' },
  tipoLabelActivo: { color: '#fff' },
  campo:           { marginBottom: 20 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12,
    padding: 14, fontSize: 15, color: '#111827', backgroundColor: '#F9FAFB',
  },
  avisoBox: {
    backgroundColor: '#EFF6FF', borderRadius: 14, padding: 16,
    marginBottom: 20, borderWidth: 1, borderColor: '#BFDBFE', gap: 8,
  },
  avisoTitulo:    { fontSize: 14, fontWeight: '700', color: '#1E40AF' },
  avisoTexto:     { fontSize: 13, color: '#3B82F6', lineHeight: 19 },
  procesBox: {
    backgroundColor: '#F9FAFB', borderRadius: 14, padding: 16,
    marginBottom: 24, gap: 10, borderWidth: 1, borderColor: '#E5E7EB',
  },
  procesTitulo:   { fontSize: 14, fontWeight: '700', color: '#374151', marginBottom: 4 },
  procesItem:     { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  procesPunto: {
    width: 22, height: 22, borderRadius: 11, backgroundColor: '#111827',
    color: '#fff', fontSize: 12, fontWeight: '700',
    textAlign: 'center', lineHeight: 22, flexShrink: 0,
  },
  procesTexto:    { flex: 1, fontSize: 13, color: '#6B7280', lineHeight: 19 },
  btn: {
    backgroundColor: '#111827', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center',
  },
  btnDisabled:    { opacity: 0.5 },
  btnText:        { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnCancelar:    { alignItems: 'center', paddingVertical: 14 },
  btnCancelarText: { color: '#6B7280', fontSize: 15 },
});

// @ts-nocheck
// =============================================================================
// poolsar v0.2.2 — Pantalla Subir Documento de Identidad
// TextInput real (Android compatible) + subida de fotos a MinIO
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, ScrollView, Image,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../services/api.service';

type TipoDoc = 'dui' | 'pasaporte' | 'licencia_conducir';

interface DocImagen { uri: string; mimeType: string; }

const TIPOS: { value: TipoDoc; label: string; emoji: string }[] = [
  { value: 'dui', label: 'Cédula (DUI)', emoji: '🪪' },
  { value: 'licencia_conducir', label: 'Licencia', emoji: '🚗' },
  { value: 'pasaporte', label: 'Pasaporte', emoji: '📔' },
];

async function elegirFoto(campo: string): Promise<DocImagen | null> {
  return new Promise((resolve) => {
    Alert.alert(`Foto ${campo}`, '¿Cómo deseas agregar la foto?', [
      {
        text: 'Cámara',
        onPress: async () => {
          const { status } = await ImagePicker.requestCameraPermissionsAsync();
          if (status !== 'granted') { Alert.alert('Permiso requerido', 'Se necesita acceso a la cámara.'); resolve(null); return; }
          const r = await ImagePicker.launchCameraAsync({ quality: 0.8, allowsEditing: true, aspect: [4, 3] });
          resolve(r.canceled || !r.assets[0] ? null : { uri: r.assets[0].uri, mimeType: r.assets[0].mimeType ?? 'image/jpeg' });
        },
      },
      {
        text: 'Galería',
        onPress: async () => {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') { Alert.alert('Permiso requerido', 'Se necesita acceso a la galería.'); resolve(null); return; }
          const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.8, allowsEditing: true, aspect: [4, 3] });
          resolve(r.canceled || !r.assets[0] ? null : { uri: r.assets[0].uri, mimeType: r.assets[0].mimeType ?? 'image/jpeg' });
        },
      },
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(null) },
    ]);
  });
}

async function subirFoto(imagen: DocImagen, tipo: string, sufijo: string): Promise<string> {
  const { uploadUrl, publicUrl } = await apiClient.post<{ uploadUrl: string; publicUrl: string; key: string }>(
    '/storage/presign',
    { tipo, contentType: imagen.mimeType, sufijo },
  );

  // En React Native usar XMLHttpRequest para subir archivos locales
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', imagen.mimeType);
    xhr.onload = () => xhr.status === 200 ? resolve() : reject(new Error(`HTTP ${xhr.status}`));
    xhr.onerror = () => reject(new Error('Network error'));
    xhr.send({ uri: imagen.uri, type: imagen.mimeType, name: 'upload' } as any);
  });

  return publicUrl;
}

export default function NuevoDocumentoScreen() {
  const queryClient = useQueryClient();
  const [tipo, setTipo] = useState<TipoDoc>('cedula');
  const [numero, setNumero] = useState('');
  const [fechaVence, setFechaVence] = useState('');
  const [frente, setFrente] = useState<DocImagen | null>(null);
  const [reverso, setReverso] = useState<DocImagen | null>(null);
  const [selfie, setSelfie] = useState<DocImagen | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  const { mutate: registrar } = useMutation({
    mutationFn: (urls: { urlFrente: string; urlReverso?: string; urlSelfie?: string }) =>
      apiClient.post('/users/me/documentos', {
        tipo, numero: numero.trim(),
        fechaVencimiento: fechaVence.trim() || undefined,
        ...urls,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
      Alert.alert('✅ Documento enviado', 'Tu documento está en revisión. Te notificaremos en 24h.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    },
    onError: (err) => Alert.alert('Error', String(err instanceof Error ? err.message : 'No se pudo enviar.')),
  });

  const handleEnviar = async () => {
    // Validaciones con mensajes específicos
    if (!numero.trim()) {
      Alert.alert('Falta el número', 'Ingresa el número del documento antes de continuar.');
      return;
    }
    if (numero.trim().length < 3) {
      Alert.alert('Número inválido', 'El número del documento parece muy corto. Verifica e intenta de nuevo.');
      return;
    }
    if (!frente) {
      Alert.alert('Falta la foto del frente', 'La foto del frente del documento es obligatoria. Toca "Agregar foto del frente" para tomarla.');
      return;
    }

    setSubiendo(true);
    try {
      const [urlFrente, urlReverso, urlSelfie] = await Promise.all([
        subirFoto(frente, tipo, 'frente'),
        reverso ? subirFoto(reverso, tipo, 'reverso') : Promise.resolve(undefined),
        selfie ? subirFoto(selfie, tipo, 'selfie') : Promise.resolve(undefined),
      ]);
      registrar({ urlFrente, urlReverso, urlSelfie });
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'Error desconocido';
      if (mensaje.includes('Network') || mensaje.includes('fetch')) {
        Alert.alert('Error de conexión', 'No se pudo conectar al servidor. Verifica tu conexión a internet e intenta de nuevo.');
      } else if (mensaje.includes('HTTP 4')) {
        Alert.alert('Error al subir', 'No tienes permiso para subir archivos. Cierra sesión y vuelve a entrar.');
      } else {
        Alert.alert('Error al subir', `No se pudieron subir las fotos: ${mensaje}`);
      }
    } finally {
      setSubiendo(false);
    }
  };

  const FotoBtn = ({ imagen, onPress, label }: { imagen: DocImagen | null; onPress: () => void; label: string }) => (
    <TouchableOpacity style={imagen ? s.fotoPreviewContainer : s.fotoBtn} onPress={onPress}>
      {imagen ? (
        <>
          <Image source={{ uri: imagen.uri }} style={s.fotoPreview} />
          <Text style={s.fotoTexto}>Toca para cambiar</Text>
        </>
      ) : (
        <>
          <Text style={s.fotoBtnEmoji}>📷</Text>
          <Text style={s.fotoBtnTexto}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <Text style={s.titulo}>Subir documento</Text>
      <Text style={s.subtitulo}>Tu documento será revisado en 24h. Necesario para el badge ✓ Verificado.</Text>

      {/* Tipo */}
      <Text style={s.label}>Tipo de documento</Text>
      <View style={s.tiposRow}>
        {TIPOS.map((t) => (
          <TouchableOpacity key={t.value} style={[s.tipoPill, tipo === t.value && s.tipoPillActivo]} onPress={() => setTipo(t.value)}>
            <Text style={s.tipoEmoji}>{t.emoji}</Text>
            <Text style={[s.tipoLabel, tipo === t.value && s.tipoLabelActivo]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Número */}
      <Text style={s.label}>Número del documento *</Text>
      <TextInput
        style={s.input} value={numero} onChangeText={setNumero}
        placeholder={tipo === 'cedula' ? '8-123-456' : tipo === 'pasaporte' ? 'PA000000' : '8-123-456'}
        placeholderTextColor="#9CA3AF" autoCapitalize="characters" maxLength={20}
      />

      {/* Fecha vencimiento */}
      <Text style={[s.label, { marginTop: 16 }]}>Fecha de vencimiento (opcional)</Text>
      <TextInput
        style={s.input} value={fechaVence} onChangeText={setFechaVence}
        placeholder="AAAA-MM-DD" placeholderTextColor="#9CA3AF" maxLength={10}
        keyboardType="numeric"
      />

      {/* Fotos */}
      <Text style={[s.label, { marginTop: 16 }]}>📄 Foto del frente *</Text>
      <FotoBtn imagen={frente} onPress={async () => { const img = await elegirFoto('frente'); if (img) setFrente(img); }} label="Agregar foto del frente" />

      <Text style={[s.label, { marginTop: 16 }]}>📄 Foto del reverso</Text>
      <FotoBtn imagen={reverso} onPress={async () => { const img = await elegirFoto('reverso'); if (img) setReverso(img); }} label="Agregar foto del reverso" />

      <Text style={[s.label, { marginTop: 16 }]}>🤳 Selfie con el documento</Text>
      <FotoBtn imagen={selfie} onPress={async () => { const img = await elegirFoto('selfie'); if (img) setSelfie(img); }} label="Tomar selfie con documento" />

      {/* Botón */}
      <TouchableOpacity style={[s.btn, subiendo && s.btnDisabled]} onPress={handleEnviar} disabled={subiendo}>
        {subiendo
          ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><ActivityIndicator color="#fff" /><Text style={s.btnText}>Subiendo...</Text></View>
          : <Text style={s.btnText}>Enviar para verificación</Text>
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
  content: { padding: 24, paddingBottom: 48 },
  titulo: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 6 },
  subtitulo: { fontSize: 14, color: '#6B7280', lineHeight: 21, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 8 },
  tiposRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  tipoPill: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB', gap: 4 },
  tipoPillActivo: { backgroundColor: '#111827', borderColor: '#111827' },
  tipoEmoji: { fontSize: 22 },
  tipoLabel: { fontSize: 11, fontWeight: '600', color: '#6B7280', textAlign: 'center' },
  tipoLabelActivo: { color: '#fff' },
  input: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, padding: 14, fontSize: 15, color: '#111827', backgroundColor: '#F9FAFB' },
  fotoBtn: { borderWidth: 2, borderColor: '#D1D5DB', borderStyle: 'dashed', borderRadius: 12, padding: 24, alignItems: 'center', backgroundColor: '#F9FAFB', marginBottom: 4 },
  fotoBtnEmoji: { fontSize: 28, marginBottom: 6 },
  fotoBtnTexto: { fontSize: 14, color: '#6B7280', fontWeight: '600' },
  fotoPreviewContainer: { marginBottom: 4, alignItems: 'center' },
  fotoPreview: { width: '100%', height: 180, borderRadius: 12, resizeMode: 'cover' },
  fotoTexto: { fontSize: 12, color: '#6B7280', marginTop: 6 },
  btn: { backgroundColor: '#111827', borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 28 },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnCancelar: { alignItems: 'center', paddingVertical: 14 },
  btnCancelarText: { color: '#6B7280', fontSize: 15 },
});
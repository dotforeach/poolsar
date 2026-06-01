// =============================================================================
// poolsar v0.2.2 — Componente AvatarUploader
// Toca el avatar para cambiar la foto de perfil
// Compartido entre conductor y pasajero
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, Image,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../services/api.service';

interface AvatarUploaderProps {
  nombre:     string;
  avatarUrl:  string | null;
  size?:      number;
}

async function subirAvatar(uri: string, mimeType: string, userId: string): Promise<string> {
  // 1. Obtener URL presignada
  const { uploadUrl, publicUrl } = await apiClient.post<{
    uploadUrl: string; publicUrl: string; key: string;
  }>('/storage/presign', { tipo: 'avatar', contentType: mimeType });

  // 2. Subir imagen a MinIO con XHR (funciona en React Native)
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.onload  = () => xhr.status === 200 ? resolve() : reject(new Error(`HTTP ${xhr.status}: ${xhr.responseText}`));
    xhr.onerror = () => reject(new Error('Error de red al subir avatar'));
    xhr.send({ uri, type: mimeType, name: 'avatar' } as any);
  });

  return publicUrl;
}

export function AvatarUploader({ nombre, avatarUrl, size = 72 }: AvatarUploaderProps) {
  const queryClient = useQueryClient();
  const [subiendo, setSubiendo] = useState(false);

  const { mutate: actualizarPerfil } = useMutation({
    mutationFn: (url: string) => apiClient.patch('/users/me', { avatarUrl: url }),
    onSuccess:  () => queryClient.invalidateQueries({ queryKey: ['perfil'] }),
    onError:    () => Alert.alert('Error', 'No se pudo actualizar el avatar.'),
  });

  const handleTocar = () => {
    Alert.alert('Foto de perfil', '¿Cómo deseas actualizar tu foto?', [
      {
        text: 'Cámara',
        onPress: async () => {
          const { status } = await ImagePicker.requestCameraPermissionsAsync();
          if (status !== 'granted') { Alert.alert('Permiso requerido', 'Se necesita acceso a la cámara.'); return; }
          const r = await ImagePicker.launchCameraAsync({ quality: 0.8, allowsEditing: true, aspect: [1, 1] });
          if (!r.canceled && r.assets[0]) await procesarImagen(r.assets[0].uri, r.assets[0].mimeType ?? 'image/jpeg');
        },
      },
      {
        text: 'Galería',
        onPress: async () => {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') { Alert.alert('Permiso requerido', 'Se necesita acceso a la galería.'); return; }
          const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.8, allowsEditing: true, aspect: [1, 1] });
          if (!r.canceled && r.assets[0]) await procesarImagen(r.assets[0].uri, r.assets[0].mimeType ?? 'image/jpeg');
        },
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  const procesarImagen = async (uri: string, mimeType: string) => {
    setSubiendo(true);
    try {
      const publicUrl = await subirAvatar(uri, mimeType, '');
      actualizarPerfil(publicUrl);
    } catch (err) {
      Alert.alert('Error', 'No se pudo subir la foto. Intenta de nuevo.');
      console.error('Error subiendo avatar:', err);
    } finally {
      setSubiendo(false);
    }
  };

  const inicial = (nombre ?? '?').charAt(0).toUpperCase();

  return (
    <TouchableOpacity onPress={handleTocar} disabled={subiendo} style={styles.container}>
      {subiendo ? (
        <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
          <ActivityIndicator color="#fff" />
        </View>
      ) : avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          style={[styles.avatarImg, { width: size, height: size, borderRadius: size / 2 }]}
        />
      ) : (
        <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
          <Text style={[styles.inicial, { fontSize: size * 0.4 }]}>{inicial}</Text>
        </View>
      )}
      <View style={styles.badge}>
        <Text style={styles.badgeText}>📷</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container:  { position: 'relative', alignSelf: 'center' },
  avatar:     { backgroundColor: '#374151', alignItems: 'center', justifyContent: 'center' },
  avatarImg:  { resizeMode: 'cover' },
  inicial:    { color: '#fff', fontWeight: 'bold' },
  badge: {
    position: 'absolute', bottom: 0, right: 0,
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: '#111827', borderWidth: 2, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  badgeText: { fontSize: 10 },
});
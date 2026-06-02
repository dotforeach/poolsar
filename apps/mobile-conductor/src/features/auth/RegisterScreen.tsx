// @ts-nocheck
// =============================================================================
// poolsar v0.1.0 — App Conductor: Pantalla de Registro
// apps/mobile-conductor/src/features/auth/RegisterScreen.tsx
// Solo permite registro como conductor.
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import { router }       from 'expo-router';
import { useAuthStore } from '../../store/auth.store';
import { authService }  from '../../services/api.service';
import { ApiError }     from '../../services/api.service';

export default function RegisterConductorScreen() {
  const [fullName,  setFullName]  = useState('');
  const [email,     setEmail]     = useState('');
  const [phone,     setPhone]     = useState('');
  const [password,  setPassword]  = useState('');
  const [password2, setPassword2] = useState('');
  const [loading,   setLoading]   = useState(false);
  const { login } = useAuthStore();

  const handleRegister = async () => {
    if (!fullName || !email || !password) {
      Alert.alert('Campos requeridos', 'Completa nombre, email y contraseña.');
      return;
    }
    if (password !== password2) {
      Alert.alert('Error', 'Las contraseñas no coinciden.');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Error', 'La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setLoading(true);
    try {
      await authService.register({ email: email.trim().toLowerCase(), password, fullName: fullName.trim(), role: 'conductor', phone: phone.trim() || undefined });
      // Auto-login tras registro exitoso
      await login(email.trim().toLowerCase(), password);
      router.replace('/onboarding');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Error al registrarse. Intenta de nuevo.';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.titulo}>Crear cuenta</Text>
      <Text style={styles.subtitulo}>Regístrate como conductor en poolsar</Text>

      <Text style={styles.label}>Nombre completo</Text>
      <TextInput style={styles.input} value={fullName} onChangeText={setFullName}
        placeholder="Tu nombre completo" placeholderTextColor="#9CA3AF" autoCapitalize="words" />

      <Text style={styles.label}>Email</Text>
      <TextInput style={styles.input} value={email} onChangeText={setEmail}
        placeholder="tu@email.com" placeholderTextColor="#9CA3AF"
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" />

      <Text style={styles.label}>Teléfono (opcional)</Text>
      <TextInput style={styles.input} value={phone} onChangeText={setPhone}
        placeholder="+502 1234 5678" placeholderTextColor="#9CA3AF" keyboardType="phone-pad" />

      <Text style={styles.label}>Contraseña</Text>
      <TextInput style={styles.input} value={password} onChangeText={setPassword}
        placeholder="Mínimo 8 caracteres" placeholderTextColor="#9CA3AF" secureTextEntry />

      <Text style={styles.label}>Confirmar contraseña</Text>
      <TextInput style={styles.input} value={password2} onChangeText={setPassword2}
        placeholder="Repite tu contraseña" placeholderTextColor="#9CA3AF" secureTextEntry />

      <View style={styles.infoBox}>
        <Text style={styles.infoText}>
          Al registrarte como conductor necesitarás subir tu licencia de conducir y registrar tu vehículo antes de crear rides.
        </Text>
      </View>

      <TouchableOpacity
        style={[styles.btnRegistrar, loading && styles.btnDisabled]}
        onPress={handleRegister} disabled={loading}
      >
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Crear cuenta de conductor</Text>}
      </TouchableOpacity>

      <TouchableOpacity onPress={() => router.back()} style={styles.btnVolver}>
        <Text style={styles.btnVolverText}>← Ya tengo cuenta</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#fff' },
  content:      { padding: 24, paddingBottom: 40 },
  titulo:       { fontSize: 26, fontWeight: '800', color: '#111827', marginBottom: 4 },
  subtitulo:    { fontSize: 15, color: '#6B7280', marginBottom: 28 },
  label:        { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6, marginTop: 12 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10,
    padding: 13, fontSize: 15, color: '#111827', backgroundColor: '#F9FAFB',
  },
  infoBox:      { backgroundColor: '#EFF6FF', borderRadius: 10, padding: 14, marginTop: 20 },
  infoText:     { fontSize: 13, color: '#1D4ED8', lineHeight: 20 },
  btnRegistrar: { backgroundColor: '#111827', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 24 },
  btnText:      { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnDisabled:  { opacity: 0.5 },
  btnVolver:    { alignItems: 'center', marginTop: 16, padding: 8 },
  btnVolverText:{ color: '#6B7280', fontSize: 15 },
});

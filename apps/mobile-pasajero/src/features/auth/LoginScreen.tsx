// =============================================================================
// poolsar v0.1.0 — Pantalla de Login
// Expo Router: apps/mobile/src/features/auth/LoginScreen.tsx
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert,
} from 'react-native';
import { router }           from 'expo-router';
import { useAuthStore }     from '../../store/auth.store';
import { ApiError }         from '../../services/api.service';

export default function LoginScreen() {
  const [email,      setEmail]      = useState('');
  const [password,   setPassword]   = useState('');
  const [cargando,   setCargando]   = useState(false);
  const { login }                   = useAuthStore();

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Error', 'Completa todos los campos.');
      return;
    }

    setCargando(true);
    try {
      await login(email.trim().toLowerCase(), password);
      // Expo Router redirige automáticamente al layout del rol
      router.replace('/(tabs)');
    } catch (err) {
      const mensaje = err instanceof ApiError
        ? err.message
        : 'Error de conexión. Verifica tu internet.';
      Alert.alert('Error al iniciar sesión', mensaje);
    } finally {
      setCargando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.inner}>
        {/* Logo / Header */}
        <View style={styles.header}>
          <Text style={styles.logoText}>poolsar</Text>
          <Text style={styles.tagline}>Comparte el viaje, comparte el camino</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <Text style={styles.label}>Correo electrónico</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="tu@email.com"
            placeholderTextColor="#9CA3AF"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="next"
          />

          <Text style={styles.label}>Contraseña</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor="#9CA3AF"
            secureTextEntry
            autoComplete="password"
            returnKeyType="go"
            onSubmitEditing={handleLogin}
          />

          <TouchableOpacity
            style={[styles.btnPrimary, cargando && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={cargando}
            activeOpacity={0.85}
          >
            {cargando
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnPrimaryText}>Iniciar sesión</Text>
            }
          </TouchableOpacity>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>¿No tienes cuenta?</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.btnSecondary}
            onPress={() => router.push('/register')}
            activeOpacity={0.85}
          >
            <Text style={styles.btnSecondaryText}>Crear cuenta como conductor</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.btnSecondary}
            onPress={() => router.push('/register?role=pasajero')}
            activeOpacity={0.85}
          >
            <Text style={styles.btnSecondaryText}>Crear cuenta como pasajero</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/forgot-password')}
            style={styles.btnOlvide}
          >
            <Text style={styles.btnOlvideText}>Olvidé mi contraseña</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#fff' },
  inner:       { flex: 1, padding: 24, justifyContent: 'center' },
  header:      { alignItems: 'center', marginBottom: 40 },
  logoText: {
    fontSize: 40, fontWeight: 'bold',
    color: '#111827', letterSpacing: -1,
  },
  tagline:     { fontSize: 14, color: '#6B7280', marginTop: 8 },
  form:        { gap: 8 },
  label:       { fontSize: 14, fontWeight: '500', color: '#374151', marginTop: 8 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB',
    borderRadius: 10, padding: 14,
    fontSize: 16, color: '#111827',
    backgroundColor: '#F9FAFB',
  },
  btnPrimary: {
    backgroundColor: '#111827', borderRadius: 10,
    padding: 16, alignItems: 'center', marginTop: 16,
  },
  btnPrimaryText:   { color: '#fff', fontSize: 16, fontWeight: '600' },
  btnDisabled:      { opacity: 0.6 },
  divider:          { flexDirection: 'row', alignItems: 'center', marginVertical: 20, gap: 12 },
  dividerLine:      { flex: 1, height: 1, backgroundColor: '#E5E7EB' },
  dividerText:      { fontSize: 13, color: '#9CA3AF' },
  btnSecondary: {
    borderWidth: 1, borderColor: '#D1D5DB',
    borderRadius: 10, padding: 14,
    alignItems: 'center', marginTop: 8,
  },
  btnSecondaryText: { color: '#374151', fontSize: 15, fontWeight: '500' },
  btnOlvide:        { alignItems: 'center', paddingVertical: 14 },
  btnOlvideText:    { color: '#6366F1', fontSize: 14, fontWeight: '500' },
});

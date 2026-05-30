import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { router }       from 'expo-router';
import { useAuthStore } from '../../store/auth.store';
import { ApiError }     from '../../services/api.service';

export default function LoginScreen() {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const { login } = useAuthStore();

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Error', 'Ingresa tu correo y contraseña');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace('/(tabs)');
    } catch (err) {
      const mensaje = err instanceof ApiError
        ? err.message
        : 'Error de conexión. Verifica tu internet.';
      Alert.alert('Error al iniciar sesión', mensaje);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.inner}>
        <Text style={styles.title}>poolsar</Text>
        <Text style={styles.subtitle}>Comparte el viaje, comparte el camino</Text>

        <TextInput
          style={styles.input}
          placeholder="Correo electrónico"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        <TextInput
          style={styles.input}
          placeholder="Contraseña"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          onSubmitEditing={handleLogin}
        />

        <TouchableOpacity
          style={[styles.loginButton, loading && { opacity: 0.6 }]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.loginButtonText}>Iniciar sesión</Text>
          }
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password')}>
          <Text style={styles.forgotText}>Olvidé mi contraseña</Text>
        </TouchableOpacity>

        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>¿No tienes cuenta?</Text>
          <View style={styles.dividerLine} />
        </View>

        <TouchableOpacity
          style={styles.registerButton}
          onPress={() => router.push('/(auth)/register?role=pasajero')}
        >
          <Text style={styles.registerButtonText}>Crear cuenta como pasajero</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.registerButton}
          onPress={() => router.push('/(auth)/register?role=conductor')}
        >
          <Text style={styles.registerButtonText}>Soy conductor →</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#fff' },
  inner:              { flex: 1, padding: 24, justifyContent: 'center' },
  title:              { fontSize: 42, fontWeight: '300', textAlign: 'center', marginBottom: 8, color: '#000' },
  subtitle:           { fontSize: 14, color: '#666', textAlign: 'center', marginBottom: 48 },
  input:              { borderWidth: 1, borderColor: '#e0e0e0', borderRadius: 12, padding: 16, fontSize: 16, marginBottom: 16, backgroundColor: '#fafafa' },
  loginButton:        { backgroundColor: '#000', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8, marginBottom: 16 },
  loginButtonText:    { color: '#fff', fontSize: 16, fontWeight: '500' },
  forgotText:         { textAlign: 'center', color: '#999', fontSize: 14, marginBottom: 32 },
  divider:            { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  dividerLine:        { flex: 1, height: 1, backgroundColor: '#e0e0e0' },
  dividerText:        { color: '#999', paddingHorizontal: 16, fontSize: 14 },
  registerButton:     { borderWidth: 1, borderColor: '#000', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 12 },
  registerButtonText: { color: '#000', fontSize: 16, fontWeight: '500' },
});
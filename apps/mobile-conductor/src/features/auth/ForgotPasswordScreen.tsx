// =============================================================================
// poolsar v0.2.0 — Pantalla Recuperar Contraseña
// Usa Supabase Auth para enviar el email de reset.
// El link del email redirige a la app via deep link.
// apps/mobile-conductor/src/features/auth/ForgotPasswordScreen.tsx
// apps/mobile-pasajero/src/features/auth/ForgotPasswordScreen.tsx
// =============================================================================
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { router }        from 'expo-router';
import { createClient }  from '@supabase/supabase-js';

const supabase = createClient(
  process.env['EXPO_PUBLIC_SUPABASE_URL']!,
  process.env['EXPO_PUBLIC_SUPABASE_ANON_KEY']!,
);

type Estado = 'idle' | 'enviando' | 'enviado' | 'error';

export default function ForgotPasswordScreen() {
  const [email,   setEmail]   = useState('');
  const [estado,  setEstado]  = useState<Estado>('idle');
  const [mensaje, setMensaje] = useState('');

  const handleEnviar = async () => {
    const emailLimpio = email.trim().toLowerCase();
    if (!emailLimpio || !emailLimpio.includes('@')) {
      Alert.alert('Email inválido', 'Ingresa un email válido.');
      return;
    }

    setEstado('enviando');
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(emailLimpio, {
        // El link redirige a la app via deep link configurado en app.json
        redirectTo: 'poolsar://reset-password',
      });

      if (error) {
        setEstado('error');
        setMensaje(error.message);
        return;
      }

      setEstado('enviado');
    } catch {
      setEstado('error');
      setMensaje('Error de conexión. Intenta de nuevo.');
    }
  };

  if (estado === 'enviado') {
    return (
      <View style={s.container}>
        <View style={s.content}>
          <Text style={s.checkEmoji}>📬</Text>
          <Text style={s.titulo}>Revisa tu email</Text>
          <Text style={s.subtitulo}>
            Si <Text style={s.emailDestacado}>{email.trim().toLowerCase()}</Text> está
            registrado, recibirás un link para restablecer tu contraseña.
          </Text>
          <Text style={s.nota}>
            El link expira en 1 hora. Revisa también tu carpeta de spam.
          </Text>
          <TouchableOpacity style={s.btn} onPress={() => router.back()}>
            <Text style={s.btnText}>Volver al inicio de sesión</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={s.btnReenviar}
            onPress={() => setEstado('idle')}
          >
            <Text style={s.btnReenviarText}>No recibí el email → Reenviar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={s.container}>
      <View style={s.content}>
        <Text style={s.emoji}>🔑</Text>
        <Text style={s.titulo}>Recuperar contraseña</Text>
        <Text style={s.subtitulo}>
          Ingresa el email de tu cuenta y te enviaremos un link para crear una nueva contraseña.
        </Text>

        <Text style={s.label}>Email</Text>
        <TextInput
          style={[s.input, estado === 'error' && s.inputError]}
          value={email}
          onChangeText={(t) => { setEmail(t); setEstado('idle'); }}
          placeholder="tu@email.com"
          placeholderTextColor="#9CA3AF"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          editable={estado !== 'enviando'}
        />

        {estado === 'error' && (
          <Text style={s.errorTexto}>{mensaje}</Text>
        )}

        <TouchableOpacity
          style={[s.btn, estado === 'enviando' && s.btnDisabled]}
          onPress={handleEnviar}
          disabled={estado === 'enviando'}
        >
          {estado === 'enviando'
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.btnText}>Enviar link de recuperación</Text>
          }
        </TouchableOpacity>

        <TouchableOpacity style={s.btnVolver} onPress={() => router.back()}>
          <Text style={s.btnVolverText}>← Volver</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#fff', justifyContent: 'center' },
  content:        { padding: 28 },
  emoji:          { fontSize: 48, textAlign: 'center', marginBottom: 20 },
  checkEmoji:     { fontSize: 64, textAlign: 'center', marginBottom: 20 },
  titulo: {
    fontSize: 26, fontWeight: '800', color: '#111827',
    textAlign: 'center', marginBottom: 12,
  },
  subtitulo: {
    fontSize: 15, color: '#6B7280', textAlign: 'center',
    lineHeight: 23, marginBottom: 28,
  },
  emailDestacado: { fontWeight: '600', color: '#374151' },
  nota: {
    fontSize: 13, color: '#9CA3AF', textAlign: 'center',
    marginBottom: 28, lineHeight: 20,
  },
  label:          { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 6 },
  input: {
    borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12,
    padding: 14, fontSize: 15, color: '#111827',
    backgroundColor: '#F9FAFB', marginBottom: 8,
  },
  inputError:     { borderColor: '#EF4444' },
  errorTexto:     { fontSize: 13, color: '#EF4444', marginBottom: 12 },
  btn: {
    backgroundColor: '#111827', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center', marginTop: 8,
  },
  btnDisabled:    { opacity: 0.5 },
  btnText:        { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnVolver:      { alignItems: 'center', marginTop: 16, padding: 8 },
  btnVolverText:  { color: '#6B7280', fontSize: 14 },
  btnReenviar:    { alignItems: 'center', marginTop: 12, padding: 8 },
  btnReenviarText: { color: '#6366F1', fontSize: 14, fontWeight: '500' },
});

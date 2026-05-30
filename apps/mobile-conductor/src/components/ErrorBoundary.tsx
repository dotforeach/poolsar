// =============================================================================
// poolsar v0.2.0 — ErrorBoundary global
// Captura errores de render y muestra pantalla de recuperación.
// También maneja: sin conexión, token expirado, errores de API.
// apps/mobile-conductor/src/components/ErrorBoundary.tsx
// apps/mobile-pasajero/src/components/ErrorBoundary.tsx
// =============================================================================
import React, { Component, type ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}
interface State {
  hasError: boolean;
  error:    Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // En producción, enviar a Sentry u otro servicio
    console.error('[ErrorBoundary]', error.message, info.componentStack);
  }

  reset = () => this.setState({ hasError: false, error: null });

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <View style={s.container}>
          <Text style={s.emoji}>⚠️</Text>
          <Text style={s.titulo}>Algo salió mal</Text>
          <Text style={s.mensaje}>
            {this.state.error?.message ?? 'Error inesperado en la aplicación.'}
          </Text>
          <TouchableOpacity style={s.btn} onPress={this.reset}>
            <Text style={s.btnText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const s = StyleSheet.create({
  container: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: 32, backgroundColor: '#fff',
  },
  emoji:   { fontSize: 52, marginBottom: 16 },
  titulo:  { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 8 },
  mensaje: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 21, marginBottom: 24 },
  btn: {
    backgroundColor: '#111827', borderRadius: 12,
    paddingHorizontal: 28, paddingVertical: 13,
  },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});

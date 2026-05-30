// =============================================================================
// poolsar v0.2.0 — Banner de sin conexión
// Se muestra en la parte superior cuando el dispositivo no tiene internet.
// apps/mobile-conductor/src/components/NoConnectionBanner.tsx
// apps/mobile-pasajero/src/components/NoConnectionBanner.tsx
// =============================================================================
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export function NoConnectionBanner() {
  const { online }  = useNetworkStatus();
  const opacity     = useRef(new Animated.Value(0)).current;
  const translateY  = useRef(new Animated.Value(-50)).current;

  useEffect(() => {
    if (!online) {
      Animated.parallel([
        Animated.timing(opacity,    { toValue: 1, duration: 300, useNativeDriver: true }),
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(opacity,    { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -50, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [online]);

  return (
    <Animated.View style={[s.banner, { opacity, transform: [{ translateY }] }]}>
      <Text style={s.texto}>⚡ Sin conexión — algunas funciones no están disponibles</Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  banner: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 999,
    backgroundColor: '#1F2937', paddingVertical: 10, paddingHorizontal: 16,
    paddingTop: 48, // Espacio para el notch
  },
  texto: {
    color: '#F9FAFB', fontSize: 13, textAlign: 'center', fontWeight: '500',
  },
});

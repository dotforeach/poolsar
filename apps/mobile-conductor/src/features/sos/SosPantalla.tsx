// @ts-nocheck
// =============================================================================
// poolsar v0.2.2 — Pantalla SOS (Botón de Pánico)
// Cambios v0.2.2:
//   - Rutas del API corregidas (POST /sos en lugar de /sos/activar)
//   - Botón de cancelar SOS visible cuando está activo
//   - Animación pulsante en el indicador de SOS activo
//   - Botón de llamar al 911 directo
// =============================================================================
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, Vibration, Platform, Animated, Linking,
} from 'react-native';
import * as Location   from 'expo-location';
import { useMutation } from '@tanstack/react-query';
import { useSOSStore } from '../../store/sos.store';
import { sosService }  from '../../services/sos.service';
import type { CreateSosDto } from '@poolsar/types';

interface SosPantallaProps {
  rideId?: string;
}

export function SosPantalla({ rideId }: SosPantallaProps) {
  const [presionando,    setPresionando]    = useState(false);
  const [tiempoRestante, setTiempoRestante] = useState(3);
  const [intervalId,     setIntervalId]     = useState<ReturnType<typeof setInterval> | null>(null);
  const pulsoAnim = useRef(new Animated.Value(1)).current;

  const { alertaActiva, sosActivo, setAlertaActiva, limpiarAlertaActiva } = useSOSStore();

  // Animación pulsante para el indicador de SOS activo
  useEffect(() => {
    if (!sosActivo) return;
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulsoAnim, { toValue: 1.3, duration: 600, useNativeDriver: true }),
        Animated.timing(pulsoAnim, { toValue: 1,   duration: 600, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [sosActivo, pulsoAnim]);

  const { mutate: activarSos, isPending } = useMutation({
    mutationFn: (dto: CreateSosDto) => sosService.activar(dto),
    onSuccess: (alerta) => {
      setAlertaActiva(alerta);
      Vibration.vibrate([0, 500, 200, 500, 200, 500]);
      iniciarTrackingGps(alerta.id);
    },
    onError: () => {
      Alert.alert(
        'Error SOS',
        'No se pudo enviar la alerta. Llama directamente al 911.',
        [{ text: 'Llamar al 911', onPress: () => Linking.openURL('tel:911') }, { text: 'Cerrar' }]
      );
    },
  });

  const { mutate: cancelarSos } = useMutation({
    mutationFn: () => sosService.cancelar(alertaActiva!.id),
    onSuccess: () => {
      if (intervalId) clearInterval(intervalId);
      limpiarAlertaActiva();
    },
    onError: () => Alert.alert('Error', 'No se pudo cancelar la alerta.'),
  });

  const iniciarTrackingGps = useCallback((sosId: string) => {
    const id = setInterval(async () => {
      try {
        const ubicacion = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        sosService.actualizarUbicacion({
          sosId,
          lat:           ubicacion.coords.latitude,
          lng:           ubicacion.coords.longitude,
          velocidadKmh:  (ubicacion.coords.speed ?? 0) * 3.6,
        }).catch(() => {});
      } catch { }
    }, 5000);
    setIntervalId(id);
  }, []);

  useEffect(() => {
    return () => { if (intervalId) clearInterval(intervalId); };
  }, [intervalId]);

  const iniciarPresion = useCallback(() => {
    setPresionando(true);
    setTiempoRestante(3);
    let cuenta = 3;
    const timer = setInterval(() => {
      cuenta -= 1;
      setTiempoRestante(cuenta);
      if (cuenta <= 0) {
        clearInterval(timer);
        setPresionando(false);
        confirmarSos();
      }
    }, 1000);
  }, []);

  const cancelarPresion = useCallback(() => {
    setPresionando(false);
    setTiempoRestante(3);
  }, []);

  const confirmarSos = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Se necesita acceso a la ubicación para el SOS.');
      return;
    }
    const ubicacion = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    activarSos({
      rideId,
      lat: ubicacion.coords.latitude,
      lng: ubicacion.coords.longitude,
    });
  }, [rideId, activarSos]);

  const handleCancelar = () => {
    Alert.alert(
      'Cancelar SOS',
      '¿Estás seguro? La policía será notificada de la cancelación.',
      [
        { text: 'No, mantener activo', style: 'cancel' },
        { text: 'Sí, cancelar', style: 'destructive', onPress: () => cancelarSos() },
      ]
    );
  };

  // SOS activo
  if (sosActivo) {
    return (
      <View style={styles.sosActivoContainer}>
        <Animated.View style={[styles.sosActivoIndicador, { transform: [{ scale: pulsoAnim }] }]} />
        <Text style={styles.sosActivoTitulo}>🚨 ALERTA SOS ACTIVA</Text>
        <Text style={styles.sosActivoSubtitulo}>
          La policía ha sido notificada.{'\n'}
          Tu ubicación se está compartiendo en tiempo real.
        </Text>

        <TouchableOpacity
          style={styles.btnLlamar}
          onPress={() => Linking.openURL('tel:911')}
        >
          <Text style={styles.btnLlamarTexto}>📞 Llamar al 911</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.btnCancelar} onPress={handleCancelar}>
          <Text style={styles.btnCancelarTexto}>Cancelar alerta</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Pantalla normal
  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Botón de Pánico</Text>
      <Text style={styles.instruccion}>
        {presionando
          ? `Mantén presionado... (${tiempoRestante}s)`
          : 'Mantén presionado 3 segundos para activar'}
      </Text>

      <TouchableOpacity
        style={[
          styles.botonSos,
          presionando && styles.botonSosPresionado,
          isPending   && styles.botonSosCargando,
        ]}
        onPressIn={iniciarPresion}
        onPressOut={cancelarPresion}
        disabled={isPending}
        activeOpacity={0.8}
        accessible
        accessibilityLabel="Botón de pánico SOS"
        accessibilityHint="Mantén presionado 3 segundos para activar la alerta de emergencia"
      >
        <Text style={styles.botonSosTexto}>SOS</Text>
        {presionando && <Text style={styles.botonSosCuenta}>{tiempoRestante}</Text>}
      </TouchableOpacity>

      <Text style={styles.aviso}>
        Notificará a la policía y a tu contacto de emergencia inmediatamente
      </Text>

      <TouchableOpacity
        style={styles.btnLlamarDirecto}
        onPress={() => Linking.openURL('tel:911')}
      >
        <Text style={styles.btnLlamarDirectoTexto}>📞 Llamar al 911 directamente</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#fff', padding: 24,
  },
  titulo: {
    fontSize: 22, fontWeight: '700', color: '#111827',
    marginBottom: 8,
  },
  instruccion: {
    fontSize: 15, color: '#6B7280', textAlign: 'center', marginBottom: 40,
  },
  botonSos: {
    width: 180, height: 180, borderRadius: 90,
    backgroundColor: '#DC2626',
    alignItems: 'center', justifyContent: 'center',
    ...Platform.select({
      ios:     { shadowColor: '#DC2626', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 16 },
      android: { elevation: 12 },
    }),
  },
  botonSosPresionado: { backgroundColor: '#991B1B', transform: [{ scale: 0.93 }] },
  botonSosCargando:   { backgroundColor: '#9CA3AF' },
  botonSosTexto:      { color: '#fff', fontSize: 40, fontWeight: '900', letterSpacing: 4 },
  botonSosCuenta:     { color: 'rgba(255,255,255,0.8)', fontSize: 22, fontWeight: '700', marginTop: 4 },
  aviso: {
    fontSize: 13, color: '#9CA3AF', textAlign: 'center',
    marginTop: 28, maxWidth: 260, lineHeight: 20,
  },
  btnLlamarDirecto: {
    marginTop: 24, paddingHorizontal: 20, paddingVertical: 12,
    borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB',
  },
  btnLlamarDirectoTexto: { fontSize: 14, color: '#374151', fontWeight: '600' },

  // SOS activo
  sosActivoContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#FEF2F2', padding: 24,
  },
  sosActivoIndicador: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#DC2626', marginBottom: 20,
  },
  sosActivoTitulo: {
    fontSize: 26, fontWeight: '900', color: '#DC2626',
    letterSpacing: 1, marginBottom: 16, textAlign: 'center',
  },
  sosActivoSubtitulo: {
    fontSize: 16, color: '#7F1D1D', textAlign: 'center',
    lineHeight: 24, marginBottom: 32,
  },
  btnLlamar: {
    backgroundColor: '#DC2626', borderRadius: 14,
    paddingHorizontal: 32, paddingVertical: 16, marginBottom: 16, width: '100%',
    alignItems: 'center',
  },
  btnLlamarTexto: { color: '#fff', fontSize: 17, fontWeight: '700' },
  btnCancelar: {
    borderWidth: 1, borderColor: '#DC2626', borderRadius: 14,
    paddingHorizontal: 32, paddingVertical: 14, width: '100%',
    alignItems: 'center',
  },
  btnCancelarTexto: { color: '#DC2626', fontSize: 15, fontWeight: '600' },
});
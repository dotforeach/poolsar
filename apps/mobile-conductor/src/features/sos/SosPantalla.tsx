// =============================================================================
// poolsar v0.1.0 — Pantalla SOS (Botón de Pánico)
// Disponible para conductor y pasajero durante un ride activo.
// Al presionar: activa alerta, comparte GPS en tiempo real.
// =============================================================================
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, Vibration, Platform,
} from 'react-native';
import * as Location    from 'expo-location';
import { useMutation }  from '@tanstack/react-query';
import { useSOSStore }  from '../../store/sos.store';
import { sosService }   from '../../services/sos.service';
import type { CreateSosDto } from '@poolsar/types';

interface SosPantallaProps {
  rideId?: string;
}

export function SosPantalla({ rideId }: SosPantallaProps) {
  const [presionando, setPresionando]           = useState(false);
  const [tiempoRestante, setTiempoRestante]     = useState(3); // 3 segundos para confirmar
  const [sosActivo, setSosActivo]               = useState(false);
  const [intervalId, setIntervalId]             = useState<ReturnType<typeof setInterval> | null>(null);

  const { setAlertaActiva } = useSOSStore();

  const { mutate: activarSos, isPending } = useMutation({
    mutationFn: (dto: CreateSosDto) => sosService.activar(dto),
    onSuccess: (alerta) => {
      setSosActivo(true);
      setAlertaActiva(alerta);
      Vibration.vibrate([0, 500, 200, 500, 200, 500]); // Patrón de vibración SOS
      iniciarTrackingGps(alerta.id);
    },
    onError: () => {
      Alert.alert(
        'Error SOS',
        'No se pudo enviar la alerta. Llama directamente al 911.',
        [{ text: 'Entendido' }],
      );
    },
  });

  // ---------------------------------------------------------------------------
  // Iniciar tracking GPS cada 5 segundos durante el SOS
  // ---------------------------------------------------------------------------
  const iniciarTrackingGps = useCallback((sosId: string) => {
    const id = setInterval(async () => {
      const ubicacion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      sosService.actualizarUbicacion({
        sosId,
        lat: ubicacion.coords.latitude,
        lng: ubicacion.coords.longitude,
        velocidadKmh: ((ubicacion.coords.speed ?? 0) * 3.6),
      }).catch(() => {
        // Si falla la actualización de ubicación, no interrumpir el SOS
      });
    }, 5000);
    setIntervalId(id);
  }, []);

  useEffect(() => {
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [intervalId]);

  // ---------------------------------------------------------------------------
  // Lógica del botón — mantener presionado 3 segundos para activar
  // ---------------------------------------------------------------------------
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

    const ubicacion = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    activarSos({
      rideId,
      lat: ubicacion.coords.latitude,
      lng: ubicacion.coords.longitude,
    });
  }, [rideId, activarSos]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  if (sosActivo) {
    return (
      <View style={styles.sosActivoContainer}>
        <View style={styles.sosActivoIndicador} />
        <Text style={styles.sosActivoTitulo}>ALERTA SOS ACTIVA</Text>
        <Text style={styles.sosActivoSubtitulo}>
          La policía ha sido notificada.{'\n'}
          Tu ubicación se está compartiendo.
        </Text>
        <Text style={styles.llamaEmergencia}>Llama al 911 si es necesario</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.instruccion}>
        {presionando
          ? `Suelta para cancelar (${tiempoRestante}s)`
          : 'Mantén presionado 3 segundos para activar'}
      </Text>

      <TouchableOpacity
        style={[
          styles.botonSos,
          presionando && styles.botonSosPresionado,
          isPending  && styles.botonSosCargando,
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
        {presionando && (
          <Text style={styles.botonSosCuenta}>{tiempoRestante}</Text>
        )}
      </TouchableOpacity>

      <Text style={styles.aviso}>
        Notificará a la policía y a tu contacto de emergencia
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems:     'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    padding: 24,
  },
  instruccion: {
    fontSize:   16,
    color:      '#666',
    textAlign:  'center',
    marginBottom: 32,
  },
  botonSos: {
    width:           160,
    height:          160,
    borderRadius:    80,
    backgroundColor: '#DC2626',
    alignItems:      'center',
    justifyContent:  'center',
    // Sombra para dar sensación de botón físico
    ...Platform.select({
      ios: {
        shadowColor:   '#DC2626',
        shadowOffset:  { width: 0, height: 6 },
        shadowOpacity: 0.4,
        shadowRadius:  12,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  botonSosPresionado: {
    backgroundColor: '#991B1B',
    transform: [{ scale: 0.95 }],
  },
  botonSosCargando: {
    backgroundColor: '#9CA3AF',
  },
  botonSosTexto: {
    color:      '#fff',
    fontSize:   36,
    fontWeight: 'bold',
    letterSpacing: 4,
  },
  botonSosCuenta: {
    color:     '#fff',
    fontSize:  24,
    fontWeight: 'bold',
    marginTop: 4,
  },
  aviso: {
    fontSize:    13,
    color:       '#9CA3AF',
    textAlign:   'center',
    marginTop:   24,
    maxWidth:    240,
  },
  sosActivoContainer: {
    flex: 1,
    alignItems:      'center',
    justifyContent:  'center',
    backgroundColor: '#FEF2F2',
    padding: 24,
  },
  sosActivoIndicador: {
    width:           24,
    height:          24,
    borderRadius:    12,
    backgroundColor: '#DC2626',
    marginBottom:    16,
  },
  sosActivoTitulo: {
    fontSize:    24,
    fontWeight:  'bold',
    color:       '#DC2626',
    letterSpacing: 2,
    marginBottom:  12,
  },
  sosActivoSubtitulo: {
    fontSize:   16,
    color:      '#7F1D1D',
    textAlign:  'center',
    lineHeight: 24,
    marginBottom: 20,
  },
  llamaEmergencia: {
    fontSize:         14,
    color:            '#DC2626',
    fontWeight:       '600',
    textDecorationLine: 'underline',
  },
});

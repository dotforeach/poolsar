// @ts-nocheck
// =============================================================================
// poolsar v0.2.0 — App Conductor: Onboarding de 3 pasos
// Se muestra la primera vez que el conductor completa el registro.
// Paso 1: Bienvenida + explicación del modelo
// Paso 2: Agregar vehículo (redirige a /vehiculos/nuevo)
// Paso 3: Pantalla de espera de verificación
//
// apps/mobile-conductor/src/features/onboarding/OnboardingScreen.tsx
// =============================================================================
import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Dimensions,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuthStore }  from '../../store/auth.store';

const { width: W } = Dimensions.get('window');

const PASOS = [
  {
    emoji:    '🎉',
    titulo:   '¡Bienvenido a poolsar!',
    cuerpo:   'Conectamos conductores con pasajeros en tu ciudad. Gana dinero haciendo los trayectos que ya haces todos los días.',
    detalle:  [
      '🆓  Empieza gratis — 8 rides/mes sin costo',
      '💳  Plan Básico $8/mes — 30 rides incluidos',
      '🚀  Plan Pro $18/mes — 80 rides + prioridad en búsquedas',
    ],
    btnLabel: 'Comenzar →',
  },
  {
    emoji:    '🚗',
    titulo:   'Agrega tu vehículo',
    cuerpo:   'Para publicar rides necesitas registrar tu vehículo. El equipo de poolsar lo verificará en menos de 24 horas.',
    detalle:  [
      '📋  Placa, marca, modelo y color',
      '📸  Foto del frente e interior (opcional)',
      '📄  SOAT y revisión técnica vigentes',
    ],
    btnLabel: 'Agregar vehículo →',
  },
  {
    emoji:    '⏳',
    titulo:   'Estamos verificando tu cuenta',
    cuerpo:   'Nuestro equipo revisará tu vehículo y documentos. Te notificaremos cuando todo esté listo.',
    detalle:  [
      '✅  Tiempo de verificación: 24–48 horas',
      '📬  Recibirás una notificación en la app',
      '🏁  Ya puedes explorar la app mientras esperas',
    ],
    btnLabel: 'Ir a la app →',
  },
];

export default function OnboardingScreen() {
  const { paso: pasoParam }  = useLocalSearchParams<{ paso?: string }>();
  const [paso, setPaso]      = useState(pasoParam ? Number(pasoParam) : 0);
  const scrollRef            = useRef<ScrollView>(null);
  const { marcarOnboardingCompleto } = useAuthStore();

  // Cuando vuelve de vehiculos/nuevo con paso=2, saltar al paso 3
  useEffect(() => {
    if (pasoParam) {
      const idx = Number(pasoParam);
      setPaso(idx);
      setTimeout(() => scrollRef.current?.scrollTo({ x: idx * W, animated: true }), 100);
    }
  }, [pasoParam]);

  const irAPaso = (idx: number) => {
    setPaso(idx);
    scrollRef.current?.scrollTo({ x: idx * W, animated: true });
  };

  const handleBtn = async () => {
    if (paso === 0) {
      irAPaso(1);
    } else if (paso === 1) {
      // Navegar a agregar vehículo — al volver continúa al paso 3
      router.push({ pathname: '/vehiculos/nuevo', params: { onboarding: '1' } });
    } else {
      // Paso 3: marcar onboarding completo y entrar a la app
      await marcarOnboardingCompleto();
      router.replace('/(tabs)');
    }
  };

  const p = PASOS[paso]!;

  return (
    <View style={s.container}>
      {/* Indicador de pasos */}
      <View style={s.indicadores}>
        {PASOS.map((_, i) => (
          <View key={i} style={[s.dot, i === paso && s.dotActivo]} />
        ))}
      </View>

      {/* Contenido del paso */}
      <ScrollView
        ref={scrollRef}
        horizontal pagingEnabled
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        style={{ flex: 1 }}
      >
        {PASOS.map((item, i) => (
          <View key={i} style={[s.paso, { width: W }]}>
            <Text style={s.emoji}>{item.emoji}</Text>
            <Text style={s.titulo}>{item.titulo}</Text>
            <Text style={s.cuerpo}>{item.cuerpo}</Text>

            <View style={s.detalleBox}>
              {item.detalle.map((d, j) => (
                <Text key={j} style={s.detalleItem}>{d}</Text>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Botón de acción */}
      <View style={s.footer}>
        {paso > 0 && (
          <TouchableOpacity style={s.btnVolver} onPress={() => irAPaso(paso - 1)}>
            <Text style={s.btnVolverText}>← Atrás</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[s.btn, paso === 0 && s.btnFull]} onPress={handleBtn}>
          <Text style={s.btnText}>{p.btnLabel}</Text>
        </TouchableOpacity>
      </View>

      {/* Saltar onboarding */}
      {paso < 2 && (
        <TouchableOpacity
          style={s.btnSaltar}
          onPress={async () => {
            await marcarOnboardingCompleto();
            router.replace('/(tabs)');
          }}
        >
          <Text style={s.btnSaltarText}>Saltar por ahora</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#fff' },
  indicadores: {
    flexDirection: 'row', justifyContent: 'center', gap: 8,
    paddingTop: 56, paddingBottom: 8,
  },
  dot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: '#E5E7EB',
  },
  dotActivo:    { backgroundColor: '#111827', width: 24 },
  paso: {
    paddingHorizontal: 32, paddingTop: 32,
    alignItems: 'center', justifyContent: 'center',
  },
  emoji:        { fontSize: 72, marginBottom: 24 },
  titulo: {
    fontSize: 26, fontWeight: '800', color: '#111827',
    textAlign: 'center', marginBottom: 14,
  },
  cuerpo: {
    fontSize: 16, color: '#6B7280', textAlign: 'center',
    lineHeight: 24, marginBottom: 28,
  },
  detalleBox: {
    backgroundColor: '#F9FAFB', borderRadius: 16,
    padding: 20, width: '100%', gap: 12,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  detalleItem:  { fontSize: 15, color: '#374151', lineHeight: 22 },
  footer: {
    flexDirection: 'row', gap: 12,
    paddingHorizontal: 24, paddingBottom: 16, paddingTop: 8,
  },
  btn: {
    flex: 1, backgroundColor: '#111827', borderRadius: 14,
    paddingVertical: 16, alignItems: 'center',
  },
  btnFull:      { flex: 1 },
  btnText:      { color: '#fff', fontSize: 16, fontWeight: '700' },
  btnVolver: {
    flex: 0.45, borderWidth: 1, borderColor: '#E5E7EB',
    borderRadius: 14, paddingVertical: 16, alignItems: 'center',
  },
  btnVolverText: { color: '#6B7280', fontSize: 15, fontWeight: '500' },
  btnSaltar: {
    alignItems: 'center', paddingBottom: 24,
  },
  btnSaltarText: { color: '#9CA3AF', fontSize: 13 },
});

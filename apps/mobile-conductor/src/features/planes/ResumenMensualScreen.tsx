// @ts-nocheck
// =============================================================================
// poolsar v0.2.0 — App Conductor: Pantalla Resumen Mensual
// Muestra rides usados, plan actual, ahorro vs plan Free, y cobros pendientes.
// apps/mobile-conductor/src/features/planes/ResumenMensualScreen.tsx
// =============================================================================
import React from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Linking,
} from 'react-native';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiClient }             from '../../services/api.service';
import { formatUSD }             from '@poolsar/utils';

type PlanTipo = 'free' | 'basico' | 'pro' | 'equipo' | 'empresa';

const PLAN_INFO: Record<PlanTipo, { color: string; emoji: string; siguiente?: PlanTipo }> = {
  free:    { color: '#6B7280', emoji: '🆓', siguiente: 'basico' },
  basico:  { color: '#3B82F6', emoji: '⭐', siguiente: 'pro' },
  pro:     { color: '#8B5CF6', emoji: '🚀', siguiente: undefined },
  equipo:  { color: '#059669', emoji: '🏢', siguiente: undefined },
  empresa: { color: '#DC2626', emoji: '🏭', siguiente: undefined },
};

export default function ResumenMensualScreen() {
  const { data, isLoading } = useQuery({
    queryKey: ['resumen-mensual'],
    queryFn:  () => apiClient.get<Record<string, unknown>>('/planes/resumen-mensual'),
  });

  const { mutate: upgradePlan, isPending: upgrading } = useMutation({
    mutationFn: (plan: PlanTipo) =>
      apiClient.post<{ checkoutUrl: string }>('/planes/upgrade', { plan }),
    onSuccess: (res) => {
      const { checkoutUrl } = res as { checkoutUrl: string };
      Linking.openURL(checkoutUrl);
    },
  });

  if (isLoading) return <ActivityIndicator style={{ flex: 1, marginTop: 40 }} />;

  const plan        = (data?.plan_tipo ?? 'free') as PlanTipo;
  const planInfo    = PLAN_INFO[plan];
  const ridesUsados = Number(data?.rides_usados ?? 0);
  const ridesDisp   = Number(data?.rides_disponibles ?? 0);
  const ridesTotal  = ridesUsados + ridesDisp;
  const costoTotal  = Number(data?.costo_total_mes ?? 0);
  const ahorro      = Number(data?.ahorro_vs_free ?? 0);
  const ridesExtra  = Number(data?.rides_extra ?? 0);
  const costoExtra  = Number(data?.costo_extra ?? 0);
  const pctUsado    = ridesTotal > 0 ? (ridesUsados / ridesTotal) * 100 : 0;

  const siguientePlan = planInfo.siguiente;

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      {/* Plan actual */}
      <View style={[s.planCard, { borderColor: planInfo.color }]}>
        <View style={s.planHeader}>
          <Text style={s.planEmoji}>{planInfo.emoji}</Text>
          <View>
            <Text style={s.planLabel}>Tu plan actual</Text>
            <Text style={[s.planNombre, { color: planInfo.color }]}>
              {plan.charAt(0).toUpperCase() + plan.slice(1)}
            </Text>
          </View>
          <Text style={s.planPrecio}>
            {costoTotal > 0 ? formatUSD(costoTotal) : 'Gratis'}<Text style={s.planPrecioPer}>/mes</Text>
          </Text>
        </View>

        {/* Barra de progreso rides */}
        <View style={s.ridesSection}>
          <View style={s.ridesHeader}>
            <Text style={s.ridesLabel}>Rides usados este mes</Text>
            <Text style={s.ridesValor}>{ridesUsados} / {ridesTotal}</Text>
          </View>
          <View style={s.barra}>
            <View style={[s.barraRelleno, {
              width: `${Math.min(pctUsado, 100)}%`,
              backgroundColor: pctUsado > 80 ? '#EF4444' : planInfo.color,
            }]} />
          </View>
          {pctUsado > 80 && (
            <Text style={s.alertaRides}>
              ⚠️ Te quedan {ridesDisp} rides. {plan === 'free' ? 'Los adicionales cuestan $0.75 c/u.' : 'Considera subir de plan.'}
            </Text>
          )}
        </View>

        {/* Rides extra (solo Free) */}
        {ridesExtra > 0 && (
          <View style={s.extraBox}>
            <Text style={s.extraTitulo}>Rides adicionales este mes</Text>
            <Text style={s.extraDetalle}>
              {ridesExtra} ride{ridesExtra !== 1 ? 's' : ''} × $0.75 = <Text style={{ fontWeight: '700' }}>{formatUSD(costoExtra)}</Text>
            </Text>
            <Text style={s.extraNota}>Se cobrarán el 1ro del próximo mes.</Text>
          </View>
        )}
      </View>

      {/* Ahorro vs Free */}
      {ahorro > 0 && (
        <View style={s.ahorroCard}>
          <Text style={s.ahorroEmoji}>💰</Text>
          <View>
            <Text style={s.ahorroTitulo}>Ahorraste este mes</Text>
            <Text style={s.ahorroMonto}>{formatUSD(ahorro)}</Text>
            <Text style={s.ahorroSub}>vs pagar $0.75 por ride en plan Free</Text>
          </View>
        </View>
      )}

      {/* Estadísticas del mes */}
      <View style={s.statsGrid}>
        <StatCard label="Rides completados" valor={ridesUsados.toString()} emoji="🚗" />
        <StatCard label="Rating promedio" valor={`★ ${Number(data?.rating_promedio ?? 0).toFixed(1)}`} emoji="⭐" />
        <StatCard label="Score manejo" valor={Number(data?.driving_score ?? 0).toFixed(0)} emoji="🛡️" />
        <StatCard label="Total histórico" valor={Number(data?.rides_completados_total ?? 0).toString()} emoji="🏁" />
      </View>

      {/* CTA: Upgrade */}
      {siguientePlan && (
        <View style={s.upgradeCard}>
          <Text style={s.upgradeTitulo}>
            {plan === 'free'
              ? '¿Haces más de 11 rides/mes?'
              : '¿Quieres prioridad en las búsquedas?'}
          </Text>
          <Text style={s.upgradeSub}>
            {plan === 'free'
              ? `Plan Básico por $8/mes incluye 30 rides. Si haces 11+ rides ya te conviene.`
              : `Plan Pro por $18/mes: 80 rides + apareces primero en las búsquedas de pasajeros.`}
          </Text>
          <TouchableOpacity
            style={[s.btnUpgrade, upgrading && s.btnDisabled]}
            onPress={() => upgradePlan(siguientePlan)}
            disabled={upgrading}
          >
            <Text style={s.btnUpgradeText}>
              {upgrading ? 'Abriendo pago...' : `Mejorar a ${siguientePlan.charAt(0).toUpperCase() + siguientePlan.slice(1)}`}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Detalle rides extra */}
      {((data?.ridesExtraDetalle as unknown[]) ?? []).length > 0 && (
        <View style={s.extraDetalleSec}>
          <Text style={s.secTitulo}>Rides adicionales ({ridesExtra})</Text>
          {((data?.ridesExtraDetalle as Record<string, unknown>[]) ?? []).map((r) => (
            <View key={String(r['id'])} style={s.extraItem}>
              <Text style={s.extraItemFecha}>
                {new Date(String(r['created_at'])).toLocaleDateString('es')}
              </Text>
              <Text style={s.extraItemMonto}>{formatUSD(Number(r['monto_usd']))}</Text>
              <Text style={[s.extraItemEstado, { color: r['cobrado'] ? '#059669' : '#D97706' }]}>
                {r['cobrado'] ? '✓ Cobrado' : 'Pendiente'}
              </Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function StatCard({ label, valor, emoji }: { label: string; valor: string; emoji: string }) {
  return (
    <View style={s.statCard}>
      <Text style={s.statEmoji}>{emoji}</Text>
      <Text style={s.statValor}>{valor}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#F9FAFB' },
  content:          { padding: 16, gap: 14, paddingBottom: 32 },
  planCard: {
    backgroundColor: '#fff', borderRadius: 16,
    borderWidth: 2, padding: 18, gap: 16,
  },
  planHeader:       { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planEmoji:        { fontSize: 32 },
  planLabel:        { fontSize: 12, color: '#9CA3AF' },
  planNombre:       { fontSize: 22, fontWeight: '800' },
  planPrecio:       { marginLeft: 'auto', fontSize: 22, fontWeight: '800', color: '#111827' },
  planPrecioPer:    { fontSize: 13, fontWeight: '400', color: '#6B7280' },
  ridesSection:     { gap: 8 },
  ridesHeader:      { flexDirection: 'row', justifyContent: 'space-between' },
  ridesLabel:       { fontSize: 13, color: '#6B7280' },
  ridesValor:       { fontSize: 13, fontWeight: '700', color: '#111827' },
  barra:            { height: 10, backgroundColor: '#F3F4F6', borderRadius: 5, overflow: 'hidden' },
  barraRelleno:     { height: '100%', borderRadius: 5 },
  alertaRides:      { fontSize: 12, color: '#DC2626' },
  extraBox: {
    backgroundColor: '#FEF3C7', borderRadius: 10, padding: 12, gap: 4,
  },
  extraTitulo:      { fontSize: 13, fontWeight: '700', color: '#92400E' },
  extraDetalle:     { fontSize: 14, color: '#78350F' },
  extraNota:        { fontSize: 11, color: '#92400E' },
  ahorroCard: {
    backgroundColor: '#ECFDF5', borderRadius: 14, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 14,
    borderWidth: 1, borderColor: '#A7F3D0',
  },
  ahorroEmoji:      { fontSize: 32 },
  ahorroTitulo:     { fontSize: 13, color: '#065F46' },
  ahorroMonto:      { fontSize: 26, fontWeight: '800', color: '#059669' },
  ahorroSub:        { fontSize: 11, color: '#6B7280' },
  statsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10,
  },
  statCard: {
    backgroundColor: '#fff', borderRadius: 12, padding: 14,
    alignItems: 'center', flex: 1, minWidth: '45%',
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  statEmoji:        { fontSize: 22, marginBottom: 4 },
  statValor:        { fontSize: 18, fontWeight: '700', color: '#111827' },
  statLabel:        { fontSize: 11, color: '#9CA3AF', textAlign: 'center', marginTop: 2 },
  upgradeCard: {
    backgroundColor: '#EFF6FF', borderRadius: 14, padding: 18,
    borderWidth: 1, borderColor: '#BFDBFE', gap: 10,
  },
  upgradeTitulo:    { fontSize: 15, fontWeight: '700', color: '#1E40AF' },
  upgradeSub:       { fontSize: 13, color: '#3B82F6', lineHeight: 20 },
  btnUpgrade: {
    backgroundColor: '#1D4ED8', borderRadius: 10,
    padding: 14, alignItems: 'center',
  },
  btnUpgradeText:   { color: '#fff', fontSize: 14, fontWeight: '700' },
  btnDisabled:      { opacity: 0.5 },
  extraDetalleSec:  { gap: 8 },
  secTitulo:        { fontSize: 15, fontWeight: '700', color: '#111827' },
  extraItem: {
    backgroundColor: '#fff', borderRadius: 10, padding: 12,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  extraItemFecha:   { fontSize: 13, color: '#6B7280', flex: 1 },
  extraItemMonto:   { fontSize: 14, fontWeight: '700', color: '#111827' },
  extraItemEstado:  { fontSize: 12, fontWeight: '600', marginLeft: 8 },
});

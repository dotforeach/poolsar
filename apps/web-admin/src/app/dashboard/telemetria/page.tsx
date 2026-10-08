// @ts-nocheck
'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Telemetría con dark mode
// =============================================================================
import { fetchApi } from '../../../lib/fetchApi';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid,
} from 'recharts';

const SCORE_COLOR = (score: number) =>
  score >= 85 ? 'text-green-600 dark:text-green-400' : score >= 70 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400';

const SCORE_BG = (score: number) =>
  score >= 85 ? 'bg-green-100 dark:bg-green-900/40' : score >= 70 ? 'bg-amber-100 dark:bg-amber-900/40' : 'bg-red-100 dark:bg-red-900/40';

export default function TelemetriaPage() {
  const [umbral,      setUmbral]      = useState(70);
  const [conductorId, setConductorId] = useState<string | null>(null);
  const [rango,       setRango]       = useState(30);

  const { data: conductoresRiesgo, isLoading: cargandoLista, error: errorLista } = useQuery({
    queryKey: ['telemetria', 'riesgo', umbral],
    queryFn:  () => fetchApi(`/telemetry/reportes/conductores-riesgo?umbral=${umbral}`),
    refetchInterval: 120_000,
  });

  const { data: reporte, isLoading: cargandoReporte, error: errorReporte } = useQuery({
    queryKey: ['telemetria', 'reporte', conductorId, rango],
    queryFn:  () => {
      const desde = new Date(Date.now() - rango * 24 * 3600 * 1000).toISOString();
      return fetchApi(`/telemetry/reportes/conductor/${conductorId}?desde=${desde}&limit=20`);
    },
    enabled: !!conductorId,
  });

  const scoreData = (reporte?.resumenes ?? []).slice().reverse().map((r: Record<string, unknown>) => ({
    fecha: new Date(String(r['generado_en'])).toLocaleDateString('es', { day: '2-digit', month: 'short' }),
    score: Number(r['score_ride']).toFixed(1),
  }));

  const eventosData = conductorId && reporte ? [
    { tipo: 'Frenadas',      total: reporte.resumenes?.reduce((s: number, r: Record<string, number>) => s + (r['frenadas_bruscas'] ?? 0), 0) ?? 0 },
    { tipo: 'Aceleraciones', total: reporte.resumenes?.reduce((s: number, r: Record<string, number>) => s + (r['aceleraciones_bruscas'] ?? 0), 0) ?? 0 },
    { tipo: 'Curvas',        total: reporte.resumenes?.reduce((s: number, r: Record<string, number>) => s + (r['curvas_pronunciadas'] ?? 0), 0) ?? 0 },
    { tipo: 'Velocidad',     total: reporte.resumenes?.reduce((s: number, r: Record<string, number>) => s + (r['excesos_velocidad'] ?? 0), 0) ?? 0 },
    { tipo: 'Desvíos',       total: reporte.resumenes?.reduce((s: number, r: Record<string, number>) => s + (r['desvios_ruta'] ?? 0), 0) ?? 0 },
  ] : [];

  const descargarCsv = () => {
    const token = document.cookie.split('; ').find(r => r.startsWith('poolsar-access-token='))?.split('=')[1];
    const desde = new Date(Date.now() - rango * 24 * 3600 * 1000).toISOString();
    fetch(`/api/v1/telemetry/reportes/conductor/${conductorId}/csv?desde=${desde}`, {
      headers: { Authorization: `Bearer ${token}` },
    }).then(res => res.blob()).then(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `telemetria_${conductorId}_${rango}d.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    }).catch(() => alert('Error descargando el CSV'));
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Telemetría de Conductores</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Análisis de seguridad en el manejo</p>
      </header>

      <div className="flex h-[calc(100vh-73px)]">
        {/* Panel izquierdo */}
        <aside className="w-72 border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex flex-col overflow-hidden">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700">
            <label className="text-xs font-medium text-gray-500 dark:text-gray-400 block mb-1">
              Score máximo a mostrar: {umbral}
            </label>
            <input type="range" min={0} max={100} value={umbral}
              onChange={(e) => setUmbral(Number(e.target.value))} className="w-full" />
            <div className="flex justify-between text-xs text-gray-400 dark:text-gray-500 mt-1">
              <span>0 (todos)</span><span>100</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {errorLista && <p className="text-xs text-red-500 text-center py-4 px-3">Error cargando conductores</p>}
            {cargandoLista ? (
              <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-8">Cargando...</p>
            ) : (conductoresRiesgo ?? []).length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-300">Sin conductores bajo {umbral}</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">¡Todos tienen buen score!</p>
              </div>
            ) : (
              (conductoresRiesgo as Record<string, unknown>[]).map((c) => {
                const user  = c['users'] as Record<string, string> | null;
                const score = Number(c['driving_score'] ?? 0);
                const sel   = conductorId === String(c['id']);
                return (
                  <button key={String(c['id'])} onClick={() => setConductorId(String(c['id']))}
                    className={`w-full text-left px-4 py-3 border-b border-gray-50 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${sel ? 'bg-blue-50 dark:bg-blue-900/20 border-l-2 border-l-blue-500' : ''}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm text-gray-900 dark:text-white truncate">{user?.['full_name'] ?? '—'}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user?.['email'] ?? '—'}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{Number(c['rides_completados_total'] ?? 0)} rides</p>
                      </div>
                      <div className={`ml-3 px-2 py-1 rounded-lg text-sm font-bold ${SCORE_BG(score)} ${SCORE_COLOR(score)}`}>
                        {score.toFixed(0)}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Panel derecho */}
        <main className="flex-1 overflow-y-auto p-6">
          {!conductorId ? (
            <div className="h-full flex items-center justify-center">
              <div className="text-center">
                <div className="text-5xl mb-4">📊</div>
                <p className="text-lg font-medium text-gray-600 dark:text-gray-300">Selecciona un conductor</p>
                <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">para ver su reporte de telemetría</p>
              </div>
            </div>
          ) : cargandoReporte ? (
            <div className="flex items-center justify-center h-64">
              <p className="text-gray-400 dark:text-gray-500">Cargando reporte...</p>
            </div>
          ) : errorReporte ? (
            <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl p-6 text-sm text-red-600 dark:text-red-400">
              Error cargando el reporte.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900 dark:text-white">Reporte de telemetría</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Últimos {rango} días</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <select value={rango} onChange={(e) => setRango(Number(e.target.value))}
                      className="border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white">
                      <option value={7}>7 días</option>
                      <option value={30}>30 días</option>
                      <option value={90}>90 días</option>
                    </select>
                    <button onClick={descargarCsv}
                      className="flex items-center gap-1.5 bg-gray-900 dark:bg-gray-600 text-white text-sm font-semibold px-3 py-1.5 rounded-lg hover:bg-gray-700 dark:hover:bg-gray-500">
                      ⬇ CSV
                    </button>
                    <div className={`px-4 py-2 rounded-xl text-xl font-black ${SCORE_BG(Number((reporte?.conductor as Record<string, number>)?.['driving_score'] ?? 0))} ${SCORE_COLOR(Number((reporte?.conductor as Record<string, number>)?.['driving_score'] ?? 0))}`}>
                      {Number((reporte?.conductor as Record<string, number>)?.['driving_score'] ?? 0).toFixed(0)}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 mt-4">
                  {[
                    { label: 'Rides analizados', valor: reporte?.totalRides ?? 0 },
                    { label: 'Score promedio',   valor: reporte?.scorePromedio ?? '—' },
                    { label: 'Rating pasajeros', valor: `★ ${Number((reporte?.conductor as Record<string, number>)?.['rating_promedio'] ?? 0).toFixed(1)}` },
                  ].map(({ label, valor }) => (
                    <div key={label} className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3 text-center">
                      <p className="text-xl font-bold text-gray-900 dark:text-white">{String(valor)}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {scoreData.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Score por ride</h3>
                  <ResponsiveContainer width="100%" height={180}>
                    <LineChart data={scoreData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: number) => [`${v}`, 'Score']} />
                      <Line type="monotone" dataKey="score" stroke="#6366F1" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {eventosData.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Eventos acumulados (últimos {rango} días)</h3>
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart data={eventosData}>
                      <XAxis dataKey="tipo" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="total" fill="#EF4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Detalle por ride</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-600">
                        {['Fecha','Ruta','Score','Frenadas','Aceleraciones','Curvas','Velocidad','km','min'].map((h) => (
                          <th key={h} className="text-left px-3 py-2 font-medium text-gray-500 dark:text-gray-400">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(reporte?.resumenes as Record<string, unknown>[] ?? []).map((r) => {
                        const ride  = r['rides'] as Record<string, string> | null;
                        const score = Number(r['score_ride']);
                        return (
                          <tr key={String(r['id'])} className="border-b border-gray-50 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                            <td className="px-3 py-2 text-gray-500 dark:text-gray-400">{new Date(String(r['generado_en'])).toLocaleDateString('es')}</td>
                            <td className="px-3 py-2 text-gray-700 dark:text-gray-300 max-w-[160px] truncate">{ride?.['origen_nombre']} → {ride?.['destino_nombre']}</td>
                            <td className="px-3 py-2"><span className={`font-bold ${SCORE_COLOR(score)}`}>{score.toFixed(0)}</span></td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{Number(r['frenadas_bruscas'])}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{Number(r['aceleraciones_bruscas'])}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{Number(r['curvas_pronunciadas'])}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{Number(r['excesos_velocidad'])}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{Number(r['distancia_km']).toFixed(1)}</td>
                            <td className="px-3 py-2 text-center text-gray-700 dark:text-gray-300">{Number(r['duracion_min'])}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {(reporte?.totalRides ?? 0) === 0 && (
                    <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-8">Sin datos de telemetría en este período.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
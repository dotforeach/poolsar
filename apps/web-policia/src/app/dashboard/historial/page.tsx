// =============================================================================
// poolsar v0.1.0 — web-policia: Historial de incidentes SOS
// apps/web-policia/src/app/dashboard/historial/page.tsx
// =============================================================================
'use client';

import { useState }  from 'react';
import { useQuery }  from '@tanstack/react-query';
import { getAccessToken } from '../../../lib/auth';

// 'cerrado' es el estado de BD que la UI llama «resuelto»
type FiltroEstado = 'todos' | 'atendido' | 'falsa_alarma' | 'cerrado';

export default function HistorialPage() {
  const [filtro, setFiltro]   = useState<FiltroEstado>('todos');
  const [pagina, setPagina]   = useState(0);
  const POR_PAG = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['sos-historial', filtro, pagina],
    queryFn: async () => {
      const params = new URLSearchParams({
        excluirEstado: 'activo',
        limit: String(POR_PAG),
        offset: String(pagina * POR_PAG),
      });
      if (filtro !== 'todos') params.set('estados', filtro);
      const res = await fetch(`/api/v1/sos?${params}`, {
        headers: { Authorization: `Bearer ${getAccessToken()}` },
      });
      if (!res.ok) throw new Error(`Error cargando historial: ${res.status}`);
      const { data, total } = await res.json();
      return { alertas: data ?? [], total: total ?? 0 };
    },
  });

  const totalPags = Math.ceil((data?.total ?? 0) / POR_PAG);

  const ESTADO_STYLE: Record<string, string> = {
    atendido:     'bg-green-900/40 text-green-400 border border-green-800',
    falsa_alarma: 'bg-gray-800 text-gray-400 border border-gray-700',
    cerrado:      'bg-blue-900/40 text-blue-400 border border-blue-800',
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100">
      <header className="px-6 py-4 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h1 className="font-bold text-lg text-white">Historial de Incidentes SOS</h1>
          <p className="text-gray-400 text-sm">{data?.total ?? 0} registros en total</p>
        </div>
      </header>

      <div className="px-6 py-4">
        {/* Filtros */}
        <div className="flex gap-2 mb-5">
          {(['todos', 'atendido', 'falsa_alarma', 'cerrado'] as FiltroEstado[]).map((f) => (
            <button key={f} onClick={() => { setFiltro(f); setPagina(0); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize ${
                filtro === f
                  ? 'bg-red-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:text-white'
              }`}>
              {f === 'cerrado' ? 'resuelto' : f.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Tabla */}
        {isLoading ? (
          <p className="text-gray-500 text-center py-12">Cargando historial...</p>
        ) : (
          <>
            <div className="bg-gray-800 rounded-xl overflow-hidden border border-gray-700">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-750 border-b border-gray-700">
                    {['Fecha/Hora', 'Afectado', 'Rol', 'Vehículo', 'Estado', 'Duración'].map((h) => (
                      <th key={h} className="text-left p-3 text-gray-400 font-medium text-xs uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(data?.alertas ?? []).map((a: Record<string, unknown>) => {
                    const mins = a['cerrado_en']
                      ? Math.floor((new Date(String(a['cerrado_en'])).getTime() - new Date(String(a['activado_en'])).getTime()) / 60000)
                      : null;
                    return (
                      <tr key={String(a['id'])} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                        <td className="p-3 text-gray-400 font-mono text-xs">
                          {new Date(String(a['activado_en'])).toLocaleString('es')}
                        </td>
                        <td className="p-3">
                          <p className="text-white font-medium">{String(a['afectado_nombre'] ?? '—')}</p>
                          <p className="text-gray-500 text-xs">{String(a['afectado_telefono'] ?? '')}</p>
                        </td>
                        <td className="p-3 text-gray-400 text-xs capitalize">
                          {String(a['activado_por_rol'] ?? '').replace('_', ' ')}
                        </td>
                        <td className="p-3">
                          {a['vehiculo_placa'] ? (
                            <>
                              <p className="font-mono text-white font-bold">{String(a['vehiculo_placa'])}</p>
                              <p className="text-gray-500 text-xs">{String(a['vehiculo_color'] ?? '')} {String(a['vehiculo_marca'] ?? '')}</p>
                            </>
                          ) : <span className="text-gray-600">—</span>}
                        </td>
                        <td className="p-3">
                          <span className={`text-xs font-semibold px-2 py-1 rounded-full capitalize ${ESTADO_STYLE[String(a['estado'])] ?? 'bg-gray-800 text-gray-400'}`}>
                            {String(a['estado']).replace('_', ' ')}
                          </span>
                        </td>
                        <td className="p-3 text-gray-400 text-xs">
                          {mins != null ? `${mins} min` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                  {(data?.alertas?.length ?? 0) === 0 && (
                    <tr>
                      <td colSpan={6} className="p-10 text-center text-gray-500">
                        Sin registros para este filtro.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Paginación */}
            {totalPags > 1 && (
              <div className="flex justify-center gap-2 mt-4">
                <button disabled={pagina === 0} onClick={() => setPagina(p => p - 1)}
                  className="px-3 py-1.5 bg-gray-800 text-gray-300 rounded-lg text-sm disabled:opacity-40 hover:bg-gray-700">
                  ← Anterior
                </button>
                <span className="px-3 py-1.5 text-gray-400 text-sm">
                  {pagina + 1} / {totalPags}
                </span>
                <button disabled={pagina >= totalPags - 1} onClick={() => setPagina(p => p + 1)}
                  className="px-3 py-1.5 bg-gray-800 text-gray-300 rounded-lg text-sm disabled:opacity-40 hover:bg-gray-700">
                  Siguiente →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

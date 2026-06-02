// @ts-nocheck
'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Panel Moderador con dark mode + modal rechazo
// =============================================================================
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchApi } from '../../lib/fetchApi';

// Modal de rechazo
function ModalRechazo({
  titulo, onConfirmar, onCancelar,
}: {
  titulo: string;
  onConfirmar: (motivo: string) => void;
  onCancelar: () => void;
}) {
  const [motivo, setMotivo] = useState('');
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-sm space-y-4">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">Rechazar {titulo}</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Ingresa el motivo del rechazo. Se enviará al conductor como notificación.
        </p>
        <textarea
          className="w-full border border-gray-200 dark:border-gray-600 rounded-xl px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
          rows={3}
          placeholder="Ej: La foto del documento no es legible, por favor sube una imagen más clara."
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          autoFocus
        />
        <div className="flex gap-3">
          <button onClick={onCancelar}
            className="flex-1 border border-gray-200 dark:border-gray-600 rounded-xl py-2.5 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
            Cancelar
          </button>
          <button
            onClick={() => { if (motivo.trim()) onConfirmar(motivo.trim()); }}
            disabled={!motivo.trim()}
            className="flex-1 bg-red-600 text-white rounded-xl py-2.5 text-sm font-semibold disabled:opacity-40 hover:bg-red-700">
            Rechazar
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PanelModerador() {
  const queryClient = useQueryClient();
  const [tabActiva, setTabActiva] = useState<'cola' | 'incidentes'>('cola');
  const [filtroEstado, setFiltroEstado] = useState('abierto');
  const [modalRechazo, setModalRechazo] = useState<{ id: string; tipo: 'doc' | 'vehiculo' } | null>(null);

  const { data: stats, error: statsError } = useQuery({
    queryKey: ['moderation', 'stats'],
    queryFn: () => fetchApi('/moderation/estadisticas'),
    refetchInterval: 30_000,
  });

  const { data: cola, isLoading: cargandoCola, error: colaError } = useQuery({
    queryKey: ['moderation', 'cola'],
    queryFn: () => fetchApi('/moderation/cola-verificacion'),
    enabled: tabActiva === 'cola',
    refetchInterval: 60_000,
  });

  const { data: incidentes, isLoading: cargandoIncidentes } = useQuery({
    queryKey: ['moderation', 'incidentes', filtroEstado],
    queryFn: () => fetchApi(`/moderation/incidentes?estado=${filtroEstado}`),
    enabled: tabActiva === 'incidentes',
  });

  const { mutate: verificarDoc } = useMutation({
    mutationFn: ({ id, estado, notasRevision }: { id: string; estado: string; notasRevision?: string }) =>
      fetchApi(`/users/documentos/${id}/verificar`, {
        method: 'PATCH', body: JSON.stringify({ estado, notasRevision }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['moderation'] }),
  });

  const { mutate: verificarVehiculo } = useMutation({
    mutationFn: ({ id, verificado, notas }: { id: string; verificado: boolean; notas?: string }) =>
      fetchApi(`/vehicles/${id}/verificar`, {
        method: 'PATCH', body: JSON.stringify({ verificado, notas }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['moderation'] }),
  });

  const { mutate: actualizarIncidente } = useMutation({
    mutationFn: ({ id, estado }: { id: string; estado: string }) =>
      fetchApi(`/moderation/incidentes/${id}`, {
        method: 'PATCH', body: JSON.stringify({ estado }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['moderation'] }),
  });

  const handleConfirmarRechazo = (motivo: string) => {
    if (!modalRechazo) return;
    if (modalRechazo.tipo === 'doc') {
      verificarDoc({ id: modalRechazo.id, estado: 'rechazado', notasRevision: motivo });
    } else {
      verificarVehiculo({ id: modalRechazo.id, verificado: false, notas: motivo });
    }
    setModalRechazo(null);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Modal rechazo */}
      {modalRechazo && (
        <ModalRechazo
          titulo={modalRechazo.tipo === 'doc' ? 'documento' : 'vehículo'}
          onConfirmar={handleConfirmarRechazo}
          onCancelar={() => setModalRechazo(null)}
        />
      )}

      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <div className="flex items-center justify-between max-w-6xl mx-auto">
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Panel Moderador</h1>
            {statsError && <p className="text-xs text-red-500 mt-0.5">Error cargando estadísticas</p>}
          </div>
          <div className="flex gap-6">
            {[
              { label: 'Incidentes', valor: stats?.incidentesAbiertos, color: 'text-red-600 dark:text-red-400' },
              { label: 'Documentos', valor: stats?.documentosPendientes, color: 'text-amber-600 dark:text-amber-400' },
              { label: 'Vehículos', valor: stats?.vehiculosPendientes, color: 'text-blue-600 dark:text-blue-400' },
              { label: 'Suspendidos', valor: stats?.cuentasSuspendidas, color: 'text-gray-600 dark:text-gray-400' },
            ].map(({ label, valor, color }) => (
              <div key={label} className="text-center">
                <div className={`text-2xl font-bold ${color}`}>{valor ?? '—'}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-6">
        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg w-fit">
          {(['cola', 'incidentes'] as const).map((tab) => (
            <button key={tab} onClick={() => setTabActiva(tab)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${tabActiva === tab
                  ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                }`}>
              {tab === 'cola' ? '📋 Cola verificación' : '⚠️ Incidentes'}
            </button>
          ))}
        </div>

        {/* Cola de verificación */}
        {tabActiva === 'cola' && (
          <div className="space-y-6">
            {colaError && (
              <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3 text-sm text-red-600 dark:text-red-400">
                Error cargando la cola de verificación. Verifica la conexión con el API.
              </div>
            )}

            {cargandoCola ? <p className="text-gray-400 dark:text-gray-500 text-center py-12">Cargando...</p> : (
              <>
                {/* Documentos */}
                <section>
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
                    Documentos pendientes ({cola?.documentosPendientes?.length ?? 0})
                  </h2>
                  <div className="space-y-3">
                    {(cola?.documentosPendientes ?? []).map((doc: Record<string, unknown>) => (
                      <div key={String(doc['id'])} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 space-y-3">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <p className="font-medium text-gray-900 dark:text-white">
                              {String((doc['users'] as Record<string, string>)?.['full_name'] ?? '')}
                            </p>
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                              {String(doc['tipo'])} · {String(doc['numero'] ?? '—')}
                            </p>
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                              Vence: {doc['fecha_vencimiento']
                                ? new Date(String(doc['fecha_vencimiento'])).toLocaleDateString('es')
                                : '—'
                              } · Subido: {new Date(String(doc['created_at'])).toLocaleDateString('es')}
                            </p>
                            {(doc['users'] as Record<string, string>)?.['phone'] && (
                              <a href={`tel:${(doc['users'] as Record<string, string>)['phone']}`}
                                className="text-xs text-green-600 dark:text-green-400 font-medium mt-1 inline-block">
                                📞 {(doc['users'] as Record<string, string>)['phone']}
                              </a>
                            )}
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            <button onClick={() => verificarDoc({ id: String(doc['id']), estado: 'aprobado' })}
                              className="px-3 py-1.5 bg-green-600 text-white text-sm rounded hover:bg-green-700">
                              Aprobar
                            </button>
                            <button onClick={() => setModalRechazo({ id: String(doc['id']), tipo: 'doc' })}
                              className="px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700">
                              Rechazar
                            </button>
                          </div>
                        </div>

                        {/* Imágenes */}
                        <div className="flex gap-3 flex-wrap">
                          {doc['url_frente'] && (
                            <a href={String(doc['url_frente'])} target="_blank" rel="noopener noreferrer">
                              <img src={String(doc['url_frente'])} alt="Frente"
                                className="w-32 h-20 object-cover rounded-lg border border-gray-200 dark:border-gray-600 hover:opacity-80" />
                              <p className="text-xs text-gray-400 text-center mt-1">Frente</p>
                            </a>
                          )}
                          {doc['url_reverso'] && (
                            <a href={String(doc['url_reverso'])} target="_blank" rel="noopener noreferrer">
                              <img src={String(doc['url_reverso'])} alt="Reverso"
                                className="w-32 h-20 object-cover rounded-lg border border-gray-200 dark:border-gray-600 hover:opacity-80" />
                              <p className="text-xs text-gray-400 text-center mt-1">Reverso</p>
                            </a>
                          )}
                          {doc['url_selfie'] && (
                            <a href={String(doc['url_selfie'])} target="_blank" rel="noopener noreferrer">
                              <img src={String(doc['url_selfie'])} alt="Selfie"
                                className="w-20 h-20 object-cover rounded-full border border-gray-200 dark:border-gray-600 hover:opacity-80" />
                              <p className="text-xs text-gray-400 text-center mt-1">Selfie</p>
                            </a>
                          )}
                          {!doc['url_frente'] && !doc['url_reverso'] && !doc['url_selfie'] && (
                            <p className="text-xs text-gray-400 dark:text-gray-500 italic">Sin imágenes adjuntas</p>
                          )}
                        </div>
                      </div>
                    ))}
                    {(cola?.documentosPendientes?.length ?? 0) === 0 && (
                      <p className="text-gray-400 dark:text-gray-500 text-sm py-4 text-center">Sin documentos pendientes ✓</p>
                    )}
                  </div>
                </section>

                {/* Vehículos */}
                <section>
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white mb-3">
                    Vehículos pendientes ({cola?.vehiculosPendientes?.length ?? 0})
                  </h2>
                  <div className="space-y-3">
                    {(cola?.vehiculosPendientes ?? []).map((v: Record<string, unknown>) => (
                      <div key={String(v['id'])} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 flex items-center justify-between">
                        <div>
                          <p className="font-mono font-bold text-gray-900 dark:text-white text-lg">{String(v['placa'])}</p>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            {String(v['marca'])} {String(v['modelo'])} {String(v['anio'])} · {String(v['color'])}
                          </p>
                          <div className="flex gap-3 mt-1">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${v['soat_estado'] === 'vigente'
                                ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400'
                                : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400'
                              }`}>
                              SOAT: {String(v['soat_estado'] ?? '—')}
                            </span>
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${v['revision_tecnica_estado'] === 'vigente'
                                ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400'
                                : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400'
                              }`}>
                              Rev. Técnica: {String(v['revision_tecnica_estado'] ?? '—')}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => verificarVehiculo({ id: String(v['id']), verificado: true })}
                            className="px-3 py-1.5 bg-green-600 text-white text-sm rounded hover:bg-green-700">
                            Verificar
                          </button>
                          <button onClick={() => setModalRechazo({ id: String(v['id']), tipo: 'vehiculo' })}
                            className="px-3 py-1.5 bg-red-600 text-white text-sm rounded hover:bg-red-700">
                            Rechazar
                          </button>
                        </div>
                      </div>
                    ))}
                    {(cola?.vehiculosPendientes?.length ?? 0) === 0 && (
                      <p className="text-gray-400 dark:text-gray-500 text-sm py-4 text-center">Sin vehículos pendientes ✓</p>
                    )}
                  </div>
                </section>
              </>
            )}
          </div>
        )}

        {/* Incidentes */}
        {tabActiva === 'incidentes' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              {['abierto', 'en_revision', 'resuelto'].map((estado) => (
                <button key={estado} onClick={() => setFiltroEstado(estado)}
                  className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${filtroEstado === estado
                      ? 'bg-gray-900 dark:bg-gray-600 text-white border-gray-900 dark:border-gray-600'
                      : 'border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-gray-400 dark:hover:border-gray-400'
                    }`}>
                  {estado.replace('_', ' ')}
                </button>
              ))}
            </div>

            {cargandoIncidentes ? <p className="text-gray-400 dark:text-gray-500 text-center py-12">Cargando...</p> : (
              <div className="space-y-3">
                {(incidentes?.data ?? []).map((inc: Record<string, unknown>) => (
                  <div key={String(inc['id'])} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <p className="font-semibold text-gray-900 dark:text-white">{String(inc['titulo'])}</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{String(inc['descripcion'])}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                          {String((inc['reportador'] as Record<string, string>)?.['full_name'] ?? '')} ·{' '}
                          {new Date(String(inc['created_at'])).toLocaleDateString('es')}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1.5 ml-4">
                        {inc['estado'] === 'abierto' && (
                          <button onClick={() => actualizarIncidente({ id: String(inc['id']), estado: 'en_revision' })}
                            className="px-3 py-1.5 bg-amber-500 text-white text-xs rounded hover:bg-amber-600 whitespace-nowrap">
                            Tomar caso
                          </button>
                        )}
                        {inc['estado'] === 'en_revision' && (
                          <button onClick={() => actualizarIncidente({ id: String(inc['id']), estado: 'resuelto' })}
                            className="px-3 py-1.5 bg-green-600 text-white text-xs rounded hover:bg-green-700 whitespace-nowrap">
                            Marcar resuelto
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {(incidentes?.data?.length ?? 0) === 0 && (
                  <p className="text-gray-400 dark:text-gray-500 text-sm py-8 text-center">Sin incidentes con este estado ✓</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
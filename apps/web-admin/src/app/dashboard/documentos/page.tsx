'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Historial de documentos verificados/rechazados
// =============================================================================
import { useState }  from 'react';
import { useQuery }  from '@tanstack/react-query';
import { fetchApi }  from '../../../lib/fetchApi';

type EstadoDoc = 'aprobado' | 'rechazado' | 'vencido';

interface Documento {
  id:                string;
  tipo:              string;
  numero:            string;
  estado:            EstadoDoc;
  fecha_vencimiento: string | null;
  url_frente:        string | null;
  url_reverso:       string | null;
  url_selfie:        string | null;
  notas_revision:    string | null;
  created_at:        string;
  updated_at:        string;
  users:             { id: string; full_name: string; email: string; phone: string | null; role: string };
}

const ESTADO_COLOR: Record<EstadoDoc, string> = {
  aprobado: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  rechazado:'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  vencido:  'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400',
};

export default function HistorialDocumentosPage() {
  const [estado,   setEstado]   = useState<EstadoDoc>('aprobado');
  const [busqueda, setBusqueda] = useState('');

  const { data: docs, isLoading } = useQuery({
    queryKey: ['moderation', 'documentos', estado],
    queryFn:  () => fetchApi<Documento[]>(`/moderation/documentos?estado=${estado}`),
    refetchInterval: 60_000,
  });

  const docsFiltrados = (docs ?? []).filter(d => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return d.users?.full_name?.toLowerCase().includes(q) ||
           d.users?.email?.toLowerCase().includes(q)     ||
           d.numero?.toLowerCase().includes(q);
  });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Historial de Documentos</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Documentos verificados, rechazados y vencidos</p>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-6 space-y-4">
        {/* Filtros */}
        <div className="flex flex-wrap gap-3">
          <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg">
            {(['aprobado', 'rechazado', 'vencido'] as EstadoDoc[]).map((e) => (
              <button key={e} onClick={() => setEstado(e)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors capitalize ${
                  estado === e
                    ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                }`}>
                {e === 'aprobado' ? '✅ Aprobados' : e === 'rechazado' ? '❌ Rechazados' : '⏰ Vencidos'}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Buscar por nombre, email o número..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="flex-1 min-w-48 border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          />
        </div>

        {/* Contador */}
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {docsFiltrados.length} documento{docsFiltrados.length !== 1 ? 's' : ''}
        </p>

        {/* Lista */}
        {isLoading ? (
          <p className="text-gray-400 dark:text-gray-500 text-center py-12">Cargando...</p>
        ) : docsFiltrados.length === 0 ? (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-16 text-center">
            <p className="text-gray-400 dark:text-gray-500">No hay documentos {estado}s.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {docsFiltrados.map((doc) => (
              <div key={doc.id} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <p className="font-medium text-gray-900 dark:text-white">{doc.users?.full_name}</p>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ESTADO_COLOR[doc.estado]}`}>
                        {doc.estado}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {doc.tipo.replace('_', ' ')} · {doc.numero}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      {doc.users?.email}
                      {doc.users?.phone && (
                        <> · <a href={`tel:${doc.users.phone}`} className="text-green-600 dark:text-green-400">📞 {doc.users.phone}</a></>
                      )}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                      Subido: {new Date(doc.created_at).toLocaleDateString('es')} ·
                      Revisado: {new Date(doc.updated_at).toLocaleDateString('es')}
                      {doc.fecha_vencimiento && ` · Vence: ${new Date(doc.fecha_vencimiento).toLocaleDateString('es')}`}
                    </p>
                    {doc.notas_revision && (
                      <div className="mt-2 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-lg px-3 py-2">
                        <p className="text-xs text-red-600 dark:text-red-400">
                          <span className="font-semibold">Motivo de rechazo:</span> {doc.notas_revision}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Imágenes */}
                <div className="flex gap-3 flex-wrap">
                  {doc.url_frente && doc.url_frente !== 'pendiente' && (
                    <a href={doc.url_frente} target="_blank" rel="noopener noreferrer">
                      <img src={doc.url_frente} alt="Frente"
                        className="w-32 h-20 object-cover rounded-lg border border-gray-200 dark:border-gray-600 hover:opacity-80" />
                      <p className="text-xs text-gray-400 text-center mt-1">Frente</p>
                    </a>
                  )}
                  {doc.url_reverso && (
                    <a href={doc.url_reverso} target="_blank" rel="noopener noreferrer">
                      <img src={doc.url_reverso} alt="Reverso"
                        className="w-32 h-20 object-cover rounded-lg border border-gray-200 dark:border-gray-600 hover:opacity-80" />
                      <p className="text-xs text-gray-400 text-center mt-1">Reverso</p>
                    </a>
                  )}
                  {doc.url_selfie && (
                    <a href={doc.url_selfie} target="_blank" rel="noopener noreferrer">
                      <img src={doc.url_selfie} alt="Selfie"
                        className="w-20 h-20 object-cover rounded-full border border-gray-200 dark:border-gray-600 hover:opacity-80" />
                      <p className="text-xs text-gray-400 text-center mt-1">Selfie</p>
                    </a>
                  )}
                  {!doc.url_frente && !doc.url_reverso && !doc.url_selfie && (
                    <p className="text-xs text-gray-400 dark:text-gray-500 italic">Sin imágenes</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
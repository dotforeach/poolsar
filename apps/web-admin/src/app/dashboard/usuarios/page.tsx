// @ts-nocheck
'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Gestión de usuarios con dark mode
// =============================================================================
import { fetchApi } from '../../../lib/fetchApi';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export default function UsuariosPage() {
  const queryClient       = useQueryClient();
  const [query, setQuery] = useState('');
  const [role,  setRole]  = useState('');
  const [busco, setBusco] = useState(false);

  const { data: usuarios, isLoading } = useQuery({
    queryKey: ['usuarios', query, role],
    queryFn:  () => fetchApi(`/users/buscar?q=${encodeURIComponent(query)}&role=${role}`),
    enabled:  busco,
  });

  const { mutate: suspender } = useMutation({
    mutationFn: ({ id, motivo }: { id: string; motivo: string }) =>
      fetchApi(`/users/${id}/suspender`, { method: 'POST', body: JSON.stringify({ motivo }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['usuarios'] }),
  });

  const { mutate: reactivar } = useMutation({
    mutationFn: (id: string) => fetchApi(`/users/${id}/reactivar`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['usuarios'] }),
  });

  const ROL_COLOR: Record<string, string> = {
    conductor:      'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    pasajero:       'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
    moderador:      'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
    agente_policia: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    administrador:  'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Gestión de Usuarios</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Buscar, suspender y reactivar cuentas</p>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-6">
        <div className="flex gap-3 mb-6">
          <input
            className="flex-1 border border-gray-300 dark:border-gray-600 rounded-xl px-4 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-gray-400"
            placeholder="Buscar por nombre o email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && setBusco(true)}
          />
          <select
            className="border border-gray-300 dark:border-gray-600 rounded-xl px-3 py-2.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="">Todos los roles</option>
            <option value="conductor">Conductor</option>
            <option value="pasajero">Pasajero</option>
          </select>
          <button
            onClick={() => setBusco(true)}
            className="bg-gray-900 dark:bg-gray-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold hover:bg-gray-700 dark:hover:bg-gray-600"
          >
            Buscar
          </button>
        </div>

        {isLoading && <p className="text-gray-400 dark:text-gray-500 text-center py-8">Buscando...</p>}

        {!isLoading && busco && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-600">
                  {['Usuario', 'Rol', 'Estado', 'Registrado', 'Acciones'].map(h => (
                    <th key={h} className="text-left p-4 font-medium text-gray-600 dark:text-gray-300">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(usuarios ?? []).map((u: Record<string, string>) => (
                  <tr key={u['id']} className="border-b border-gray-50 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="p-4">
                      <p className="font-medium text-gray-900 dark:text-white">{u['full_name']}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{u['email']}</p>
                    </td>
                    <td className="p-4">
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full ${ROL_COLOR[u['role']] ?? 'bg-gray-100 text-gray-600'}`}>
                        {u['role']?.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                        u['account_status'] === 'activo'
                          ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                      }`}>
                        {u['account_status']}
                      </span>
                    </td>
                    <td className="p-4 text-gray-500 dark:text-gray-400 text-xs">
                      {new Date(u['created_at']).toLocaleDateString('es')}
                    </td>
                    <td className="p-4">
                      {u['account_status'] === 'activo' ? (
                        <button
                          onClick={() => { const m = prompt('Motivo de suspensión:'); if (m) suspender({ id: u['id'], motivo: m }); }}
                          className="text-xs text-red-600 dark:text-red-400 hover:text-red-800 font-medium"
                        >
                          Suspender
                        </button>
                      ) : (
                        <button
                          onClick={() => reactivar(u['id'])}
                          className="text-xs text-green-600 dark:text-green-400 hover:text-green-800 font-medium"
                        >
                          Reactivar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {(usuarios?.length ?? 0) === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-gray-400 dark:text-gray-500 text-sm">
                      No se encontraron usuarios con ese criterio.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {!busco && (
          <div className="text-center py-16 text-gray-400 dark:text-gray-500">
            <p className="text-lg">🔍</p>
            <p className="text-sm mt-2">Ingresa un nombre o email para buscar usuarios</p>
          </div>
        )}
      </div>
    </div>
  );
}
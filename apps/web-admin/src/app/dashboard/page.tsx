// @ts-nocheck
'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Dashboard principal con dark mode
// =============================================================================
import { fetchApi }    from '../../lib/fetchApi';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useState }    from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line,
} from 'recharts';

function StatCard({ label, valor, sub, color = 'text-gray-900 dark:text-white' }: {
  label: string; valor: number | string; sub?: string; color?: string;
}) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{label}</p>
      <p className={`text-3xl font-bold ${color}`}>{valor}</p>
      {sub && <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{sub}</p>}
    </div>
  );
}

function SectionHeader({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-bold text-gray-900 dark:text-white">{titulo}</h2>
      {subtitulo && <p className="text-sm text-gray-500 dark:text-gray-400">{subtitulo}</p>}
    </div>
  );
}

function ChartPlaceholder({ mensaje }: { mensaje: string }) {
  return (
    <div className="flex items-center justify-center h-[200px] text-sm text-gray-400 dark:text-gray-500">
      {mensaje}
    </div>
  );
}

export default function DashboardAdminPage() {
  const queryClient = useQueryClient();
  const [tabActiva, setTabActiva] = useState<'metricas' | 'roles' | 'auditoria'>('metricas');

  const { data: metrics } = useQuery({
    queryKey: ['admin', 'metrics'],
    queryFn:  () => fetchApi('/admin/metrics'),
    refetchInterval: 30_000,
  });

  const { data: ridesData, isLoading: cargandoRides } = useQuery({
    queryKey: ['admin', 'rides-semana'],
    queryFn:  () => fetchApi<{ dia: string; rides: number }[]>('/admin/metrics/rides-semana'),
    enabled:  tabActiva === 'metricas',
    refetchInterval: 60_000,
  });

  const { data: ingresosData, isLoading: cargandoIngresos } = useQuery({
    queryKey: ['admin', 'ingresos-mensuales'],
    queryFn:  () => fetchApi<{ mes: string; usd: number }[]>('/admin/metrics/ingresos-mensuales'),
    enabled:  tabActiva === 'metricas',
    refetchInterval: 300_000,
  });

  const { data: auditLog } = useQuery({
    queryKey: ['admin', 'audit'],
    queryFn:  () => fetchApi('/admin/audit-log'),
    enabled:  tabActiva === 'auditoria',
  });

  const { data: roles } = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn:  () => fetchApi('/admin/roles-privilegiados'),
    enabled:  tabActiva === 'roles',
  });

  const { mutate: crearRol, isPending: creando } = useMutation({
    mutationFn: (data: unknown) => fetchApi('/admin/roles-privilegiados', {
      method: 'POST', body: JSON.stringify(data),
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] }),
  });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-6 py-6">

        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg w-fit">
          {(['metricas', 'roles', 'auditoria'] as const).map((tab) => (
            <button key={tab} onClick={() => setTabActiva(tab)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors capitalize ${
                tabActiva === tab
                  ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              }`}
            >
              {tab === 'metricas' ? '📊 Métricas' : tab === 'roles' ? '👥 Roles' : '📋 Auditoría'}
            </button>
          ))}
        </div>

        {/* ======= MÉTRICAS ======= */}
        {tabActiva === 'metricas' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Conductores activos"    valor={metrics?.usuarios?.conductoresActivos   ?? '—'} color="text-blue-600 dark:text-blue-400" />
              <StatCard label="Pasajeros activos"      valor={metrics?.usuarios?.pasajerosActivos     ?? '—'} color="text-green-600 dark:text-green-400" />
              <StatCard label="Suscripciones activas"  valor={metrics?.finanzas?.suscripcionesActivas ?? '—'} sub="plan activo" color="text-indigo-600 dark:text-indigo-400" />
              <StatCard
                label="Ingresos del mes"
                valor={metrics?.finanzas?.ingresosMesUsd != null
                  ? `$${Number(metrics.finanzas.ingresosMesUsd).toLocaleString('en', { minimumFractionDigits: 2 })}`
                  : '—'}
                color="text-emerald-600 dark:text-emerald-400"
              />
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Rides hoy"          valor={metrics?.rides?.completadosHoy        ?? '—'} />
              <StatCard label="Rides este mes"      valor={metrics?.rides?.completadosMes        ?? '—'} />
              <StatCard label="SOS este mes"        valor={metrics?.seguridad?.sosActivadosMes   ?? '—'} color="text-red-600 dark:text-red-400" />
              <StatCard label="Incidentes abiertos" valor={metrics?.seguridad?.incidentesAbiertos ?? '—'} color="text-amber-600 dark:text-amber-400" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                <SectionHeader titulo="Rides por día (últimos 7 días)" />
                {cargandoRides ? (
                  <ChartPlaceholder mensaje="Cargando..." />
                ) : !ridesData?.length ? (
                  <ChartPlaceholder mensaje="Sin datos aún" />
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={ridesData}>
                      <XAxis dataKey="dia" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="rides" fill="#111827" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                <SectionHeader titulo="Ingresos mensuales (USD)" />
                {cargandoIngresos ? (
                  <ChartPlaceholder mensaje="Cargando..." />
                ) : !ingresosData?.length ? (
                  <ChartPlaceholder mensaje="Sin datos aún" />
                ) : (
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={ingresosData}>
                      <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(v: number) => [`$${v}`, 'USD']} />
                      <Line type="monotone" dataKey="usd" stroke="#059669" strokeWidth={2} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ======= ROLES ======= */}
        {tabActiva === 'roles' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
              <SectionHeader titulo="Roles del sistema" subtitulo="Moderadores, agentes y admins" />
              <div className="space-y-2">
                {(roles ?? []).map((u: Record<string, string>) => (
                  <div key={u['id']} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                    <div>
                      <p className="font-medium text-sm text-gray-900 dark:text-white">{u['full_name']}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{u['email']}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <RolBadge rol={u['role']} />
                      <EstadoBadge estado={u['account_status']} />
                    </div>
                  </div>
                ))}
                {(roles?.length ?? 0) === 0 && (
                  <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-6">No hay roles privilegiados registrados.</p>
                )}
              </div>
            </div>
            <CrearRolForm onCrear={crearRol} cargando={creando} />
          </div>
        )}

        {/* ======= AUDITORÍA ======= */}
        {tabActiva === 'auditoria' && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="p-5 border-b border-gray-100 dark:border-gray-700">
              <SectionHeader titulo="Log de auditoría" subtitulo="Acciones críticas del sistema" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-600">
                    <th className="text-left p-3 font-medium text-gray-600 dark:text-gray-300">Fecha</th>
                    <th className="text-left p-3 font-medium text-gray-600 dark:text-gray-300">Usuario</th>
                    <th className="text-left p-3 font-medium text-gray-600 dark:text-gray-300">Acción</th>
                    <th className="text-left p-3 font-medium text-gray-600 dark:text-gray-300">Tabla</th>
                  </tr>
                </thead>
                <tbody>
                  {(auditLog?.data ?? []).map((log: Record<string, unknown>) => (
                    <tr key={String(log['id'])} className="border-b border-gray-50 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="p-3 text-gray-500 dark:text-gray-400 font-mono text-xs">
                        {new Date(String(log['created_at'])).toLocaleString('es')}
                      </td>
                      <td className="p-3 text-gray-700 dark:text-gray-300">
                        {String((log['users'] as Record<string, string>)?.['full_name'] ?? '')}
                      </td>
                      <td className="p-3">
                        <span className="font-mono text-xs bg-gray-100 dark:bg-gray-600 dark:text-gray-200 px-2 py-1 rounded">
                          {String(log['accion'])}
                        </span>
                      </td>
                      <td className="p-3 text-gray-500 dark:text-gray-400 text-xs">{String(log['tabla_afectada'] ?? '—')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {(auditLog?.data?.length ?? 0) === 0 && (
                <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-8">No hay registros de auditoría.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-componentes
// ---------------------------------------------------------------------------
function RolBadge({ rol }: { rol: string }) {
  const colores: Record<string, string> = {
    administrador:  'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
    moderador:      'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
    agente_policia: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
  };
  return (
    <span className={`text-xs font-medium px-2 py-1 rounded-full ${colores[rol] ?? 'bg-gray-100 text-gray-600'}`}>
      {rol.replace('_', ' ')}
    </span>
  );
}

function EstadoBadge({ estado }: { estado: string }) {
  const activo = estado === 'activo';
  return (
    <span className={`text-xs font-medium px-2 py-1 rounded-full ${
      activo
        ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
        : 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'
    }`}>
      {estado}
    </span>
  );
}

function CrearRolForm({ onCrear, cargando }: { onCrear: (data: unknown) => void; cargando: boolean }) {
  const [form, setForm] = useState({ email: '', fullName: '', role: 'moderador', badgeNumero: '', unidad: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCrear(form);
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
      <SectionHeader titulo="Crear usuario privilegiado" />
      <form onSubmit={handleSubmit} className="space-y-3">
        {[
          { label: 'Email',           key: 'email',    type: 'email' },
          { label: 'Nombre completo', key: 'fullName', type: 'text'  },
        ].map(({ label, key, type }) => (
          <div key={key}>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{label}</label>
            <input
              type={type}
              className="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400"
              value={form[key as keyof typeof form]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              required
            />
          </div>
        ))}
        <div>
          <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Rol</label>
          <select
            className="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="moderador">Moderador</option>
            <option value="agente_policia">Agente de Policía</option>
            <option value="administrador">Administrador</option>
          </select>
        </div>
        {form.role === 'agente_policia' && (
          <>
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Número de badge</label>
              <input
                className="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm font-mono bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                value={form.badgeNumero}
                onChange={(e) => setForm({ ...form, badgeNumero: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Unidad / Destacamento</label>
              <input
                className="w-full border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                value={form.unidad}
                onChange={(e) => setForm({ ...form, unidad: e.target.value })}
              />
            </div>
          </>
        )}
        <button
          type="submit"
          disabled={cargando}
          className="w-full bg-gray-900 dark:bg-gray-600 text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-gray-700 dark:hover:bg-gray-500 disabled:opacity-50"
        >
          {cargando ? 'Creando...' : 'Crear usuario'}
        </button>
      </form>
    </div>
  );
}
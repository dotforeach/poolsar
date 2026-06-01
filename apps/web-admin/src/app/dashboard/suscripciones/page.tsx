'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Gestión de Suscripciones con dark mode
// =============================================================================
import { useState }  from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchApi }  from '../../../lib/fetchApi';

type PlanTipo  = 'free' | 'basico' | 'pro';
type EstadoSub = 'activa' | 'vencida' | 'suspendida' | 'cancelada';

interface Suscripcion {
  id: string; conductor_id: string; plan_tipo: PlanTipo; estado: EstadoSub;
  rides_disponibles: number; rides_extra: number;
  periodo_inicio: string; periodo_fin: string; created_at: string;
  conductores: { rating_promedio: number; rides_completados_total: number; users: { full_name: string; email: string } };
}

const PLAN_COLOR: Record<PlanTipo, string> = {
  free:   'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  basico: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  pro:    'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
};
const PLAN_PRECIO: Record<PlanTipo, string> = { free: '$0', basico: '$30', pro: '$60' };
const PLAN_RIDES:  Record<PlanTipo, number> = { free: 10, basico: 60, pro: 150 };
const ESTADO_COLOR: Record<EstadoSub, string> = {
  activa:    'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  vencida:   'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  suspendida:'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  cancelada: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400',
};

function diasRestantes(periodoFin: string): number {
  return Math.max(0, Math.ceil((new Date(periodoFin).getTime() - Date.now()) / 86400000));
}

export default function SuscripcionesPage() {
  const queryClient = useQueryClient();
  const [filtroEstado, setFiltroEstado] = useState<EstadoSub | 'todos'>('todos');
  const [filtroPlan,   setFiltroPlan]   = useState<PlanTipo | 'todos'>('todos');
  const [busqueda,     setBusqueda]     = useState('');
  const [modalSub,     setModalSub]     = useState<Suscripcion | null>(null);
  const [nuevoPlan,    setNuevoPlan]    = useState<PlanTipo>('basico');

  const { data: stats } = useQuery({
    queryKey: ['subs', 'stats'],
    queryFn:  () => fetchApi<Record<string, number>>('/subscriptions/admin/stats'),
    refetchInterval: 60_000,
  });

  const { data: subs, isLoading } = useQuery({
    queryKey: ['subs', 'lista', filtroEstado, filtroPlan],
    queryFn:  () => {
      const params = new URLSearchParams();
      if (filtroEstado !== 'todos') params.set('estado', filtroEstado);
      if (filtroPlan   !== 'todos') params.set('plan',   filtroPlan);
      return fetchApi<Suscripcion[]>(`/subscriptions/admin?${params}`);
    },
    refetchInterval: 30_000,
  });

  const { mutate: cambiarEstado } = useMutation({
    mutationFn: ({ id, estado }: { id: string; estado: string }) =>
      fetchApi(`/subscriptions/admin/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['subs'] }),
  });

  const { mutate: cambiarPlan, isPending: cambiando } = useMutation({
    mutationFn: ({ id, plan }: { id: string; plan: PlanTipo }) =>
      fetchApi(`/subscriptions/admin/${id}/plan`, { method: 'PATCH', body: JSON.stringify({ planTipo: plan }) }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['subs'] }); setModalSub(null); },
  });

  const subsFiltradas = (subs ?? []).filter(s => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return (s.conductores?.users?.full_name ?? '—').toLowerCase().includes(q) || (s.conductores?.users?.email ?? '—').toLowerCase().includes(q);
  });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Suscripciones</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Gestión de planes de conductores</p>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Activas', valor: stats?.activas ?? '—', color: 'text-green-600 dark:text-green-400'   },
            { label: 'Free',    valor: stats?.free    ?? '—', color: 'text-gray-600 dark:text-gray-300'     },
            { label: 'Básico',  valor: stats?.basico  ?? '—', color: 'text-blue-600 dark:text-blue-400'     },
            { label: 'Pro',     valor: stats?.pro     ?? '—', color: 'text-purple-600 dark:text-purple-400' },
          ].map(({ label, valor, color }) => (
            <div key={label} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 text-center">
              <p className={`text-2xl font-bold ${color}`}>{valor}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{label}</p>
            </div>
          ))}
        </div>

        {/* Filtros */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex flex-wrap gap-3">
          <input type="text" placeholder="Buscar por conductor o email..." value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm flex-1 min-w-48 bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
          <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value as EstadoSub | 'todos')}
            className="border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white">
            <option value="todos">Todos los estados</option>
            <option value="activa">Activa</option>
            <option value="vencida">Vencida</option>
            <option value="suspendida">Suspendida</option>
            <option value="cancelada">Cancelada</option>
          </select>
          <select value={filtroPlan} onChange={(e) => setFiltroPlan(e.target.value as PlanTipo | 'todos')}
            className="border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white">
            <option value="todos">Todos los planes</option>
            <option value="free">Free</option>
            <option value="basico">Básico</option>
            <option value="pro">Pro</option>
          </select>
        </div>

        {/* Tabla */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-600">
                  {['Conductor', 'Plan', 'Estado', 'Rides usados', 'Vence', 'Acciones'].map(h => (
                    <th key={h} className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-300">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading && <tr><td colSpan={6} className="text-center py-8 text-gray-400 dark:text-gray-500">Cargando...</td></tr>}
                {!isLoading && subsFiltradas.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-gray-400 dark:text-gray-500">Sin suscripciones con estos filtros.</td></tr>}
                {subsFiltradas.map((s) => {
                  const ridesUsados  = PLAN_RIDES[s.plan_tipo] - s.rides_disponibles;
                  const pctUsado     = Math.round((ridesUsados / PLAN_RIDES[s.plan_tipo]) * 100);
                  const dias         = diasRestantes(s.periodo_fin);
                  const venceProximo = dias <= 5 && s.estado === 'activa';
                  return (
                    <tr key={s.id} className="border-b border-gray-50 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900 dark:text-white">{s.conductores?.users?.full_name ?? '—'}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{s.conductores?.users?.email ?? '—'}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">★ {Number(s.conductores?.rating_promedio).toFixed(1)} · {s.conductores?.rides_completados_total} rides</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${PLAN_COLOR[s.plan_tipo]}`}>
                          {s.plan_tipo} {PLAN_PRECIO[s.plan_tipo]}/mes
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${ESTADO_COLOR[s.estado]}`}>{s.estado}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-gray-900 dark:text-white">{ridesUsados} / {PLAN_RIDES[s.plan_tipo]}</p>
                          <div className="w-24 h-1.5 bg-gray-100 dark:bg-gray-600 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${pctUsado >= 90 ? 'bg-red-500' : pctUsado >= 70 ? 'bg-amber-500' : 'bg-green-500'}`}
                              style={{ width: `${Math.min(pctUsado, 100)}%` }} />
                          </div>
                          {s.rides_extra > 0 && <p className="text-xs text-amber-600 dark:text-amber-400">+{s.rides_extra} extra</p>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className={`text-sm font-medium ${venceProximo ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'}`}>
                          {venceProximo ? `⚠️ ${dias}d` : `${dias} días`}
                        </p>
                        <p className="text-xs text-gray-400 dark:text-gray-500">{new Date(s.periodo_fin).toLocaleDateString('es')}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button onClick={() => { setModalSub(s); setNuevoPlan(s.plan_tipo); }}
                            className="text-xs font-medium text-blue-600 dark:text-blue-400 px-2 py-1 rounded border border-blue-200 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/20">
                            Cambiar plan
                          </button>
                          {s.estado === 'activa' && (
                            <button onClick={() => cambiarEstado({ id: s.id, estado: 'suspendida' })}
                              className="text-xs font-medium text-red-600 dark:text-red-400 px-2 py-1 rounded border border-red-200 dark:border-red-700 hover:bg-red-50 dark:hover:bg-red-900/20">
                              Suspender
                            </button>
                          )}
                          {s.estado === 'suspendida' && (
                            <button onClick={() => cambiarEstado({ id: s.id, estado: 'activa' })}
                              className="text-xs font-medium text-green-600 dark:text-green-400 px-2 py-1 rounded border border-green-200 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-900/20">
                              Activar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalSub && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Cambiar plan</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">Conductor: <strong className="text-gray-900 dark:text-white">{modalSub.conductores?.users?.full_name ?? '—'}</strong></p>
            <div className="space-y-2">
              {(['free', 'basico', 'pro'] as PlanTipo[]).map((plan) => (
                <button key={plan} onClick={() => setNuevoPlan(plan)}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-colors ${
                    nuevoPlan === plan
                      ? 'border-gray-900 dark:border-gray-400 bg-gray-50 dark:bg-gray-700'
                      : 'border-gray-200 dark:border-gray-600'
                  }`}>
                  <span className="font-medium capitalize text-gray-900 dark:text-white">{plan}</span>
                  <div className="text-right">
                    <p className="font-bold text-gray-900 dark:text-white">{PLAN_PRECIO[plan]}/mes</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{PLAN_RIDES[plan]} rides</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={() => setModalSub(null)}
                className="flex-1 border border-gray-200 dark:border-gray-600 rounded-xl py-2.5 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
                Cancelar
              </button>
              <button onClick={() => cambiarPlan({ id: modalSub.id, plan: nuevoPlan })}
                disabled={cambiando || nuevoPlan === modalSub.plan_tipo}
                className="flex-1 bg-gray-900 dark:bg-gray-600 text-white rounded-xl py-2.5 text-sm font-semibold disabled:opacity-40 hover:bg-gray-700 dark:hover:bg-gray-500">
                {cambiando ? 'Guardando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
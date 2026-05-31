'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Gestión de Suscripciones
// - Lista todas las suscripciones con estado, plan, conductor, rides usados
// - Filtros por estado y plan
// - Acciones: suspender, activar, cambiar plan manualmente
// =============================================================================
import { useState }  from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchApi }  from '../../../lib/fetchApi';

type PlanTipo   = 'free' | 'basico' | 'pro';
type EstadoSub  = 'activa' | 'vencida' | 'suspendida' | 'cancelada';

interface Suscripcion {
  id:                string;
  conductor_id:      string;
  plan_tipo:         PlanTipo;
  estado:            EstadoSub;
  rides_disponibles: number;
  rides_extra:       number;
  periodo_inicio:    string;
  periodo_fin:       string;
  created_at:        string;
  conductores: {
    rating_promedio:        number;
    rides_completados_total: number;
    users: { full_name: string; email: string };
  };
}

const PLAN_COLOR: Record<PlanTipo, string> = {
  free:   'bg-gray-100 text-gray-600',
  basico: 'bg-blue-100 text-blue-700',
  pro:    'bg-purple-100 text-purple-700',
};

const PLAN_PRECIO: Record<PlanTipo, string> = {
  free: '$0', basico: '$30', pro: '$60',
};

const PLAN_RIDES: Record<PlanTipo, number> = {
  free: 10, basico: 60, pro: 150,
};

const ESTADO_COLOR: Record<EstadoSub, string> = {
  activa:    'bg-green-100 text-green-700',
  vencida:   'bg-amber-100 text-amber-700',
  suspendida:'bg-red-100 text-red-700',
  cancelada: 'bg-gray-100 text-gray-500',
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
      fetchApi(`/subscriptions/admin/${id}/estado`, {
        method: 'PATCH', body: JSON.stringify({ estado }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['subs'] }),
  });

  const { mutate: cambiarPlan, isPending: cambiando } = useMutation({
    mutationFn: ({ id, plan }: { id: string; plan: PlanTipo }) =>
      fetchApi(`/subscriptions/admin/${id}/plan`, {
        method: 'PATCH', body: JSON.stringify({ planTipo: plan }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subs'] });
      setModalSub(null);
    },
  });

  const subsFiltradas = (subs ?? []).filter(s => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return (
      s.conductores.users.full_name.toLowerCase().includes(q) ||
      s.conductores.users.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <h1 className="text-xl font-bold text-gray-900">Suscripciones</h1>
        <p className="text-sm text-gray-500">Gestión de planes de conductores</p>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Activas',     valor: stats?.activas     ?? '—', color: 'text-green-600'  },
            { label: 'Free',        valor: stats?.free        ?? '—', color: 'text-gray-600'   },
            { label: 'Básico',      valor: stats?.basico      ?? '—', color: 'text-blue-600'   },
            { label: 'Pro',         valor: stats?.pro         ?? '—', color: 'text-purple-600' },
          ].map(({ label, valor, color }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <p className={`text-2xl font-bold ${color}`}>{valor}</p>
              <p className="text-sm text-gray-500 mt-1">{label}</p>
            </div>
          ))}
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Buscar por conductor o email..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm flex-1 min-w-48"
          />
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value as EstadoSub | 'todos')}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="todos">Todos los estados</option>
            <option value="activa">Activa</option>
            <option value="vencida">Vencida</option>
            <option value="suspendida">Suspendida</option>
            <option value="cancelada">Cancelada</option>
          </select>
          <select
            value={filtroPlan}
            onChange={(e) => setFiltroPlan(e.target.value as PlanTipo | 'todos')}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="todos">Todos los planes</option>
            <option value="free">Free</option>
            <option value="basico">Básico</option>
            <option value="pro">Pro</option>
          </select>
        </div>

        {/* Tabla */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  {['Conductor', 'Plan', 'Estado', 'Rides usados', 'Vence', 'Acciones'].map(h => (
                    <th key={h} className="text-left px-4 py-3 font-medium text-gray-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr><td colSpan={6} className="text-center py-8 text-gray-400">Cargando...</td></tr>
                )}
                {!isLoading && subsFiltradas.length === 0 && (
                  <tr><td colSpan={6} className="text-center py-8 text-gray-400">Sin suscripciones con estos filtros.</td></tr>
                )}
                {subsFiltradas.map((s) => {
                  const ridesUsados  = PLAN_RIDES[s.plan_tipo] - s.rides_disponibles;
                  const pctUsado     = Math.round((ridesUsados / PLAN_RIDES[s.plan_tipo]) * 100);
                  const dias         = diasRestantes(s.periodo_fin);
                  const venceProximo = dias <= 5 && s.estado === 'activa';

                  return (
                    <tr key={s.id} className="border-b border-gray-50 hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{s.conductores.users.full_name}</p>
                        <p className="text-xs text-gray-500">{s.conductores.users.email}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          ★ {Number(s.conductores.rating_promedio).toFixed(1)} · {s.conductores.rides_completados_total} rides
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${PLAN_COLOR[s.plan_tipo]}`}>
                          {s.plan_tipo} {PLAN_PRECIO[s.plan_tipo]}/mes
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${ESTADO_COLOR[s.estado]}`}>
                          {s.estado}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-gray-900">
                            {ridesUsados} / {PLAN_RIDES[s.plan_tipo]}
                          </p>
                          <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${pctUsado >= 90 ? 'bg-red-500' : pctUsado >= 70 ? 'bg-amber-500' : 'bg-green-500'}`}
                              style={{ width: `${Math.min(pctUsado, 100)}%` }}
                            />
                          </div>
                          {s.rides_extra > 0 && (
                            <p className="text-xs text-amber-600">+{s.rides_extra} extra</p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className={`text-sm font-medium ${venceProximo ? 'text-red-600' : 'text-gray-700'}`}>
                          {venceProximo ? `⚠️ ${dias}d` : `${dias} días`}
                        </p>
                        <p className="text-xs text-gray-400">
                          {new Date(s.periodo_fin).toLocaleDateString('es')}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() => { setModalSub(s); setNuevoPlan(s.plan_tipo); }}
                            className="text-xs font-medium text-blue-600 hover:text-blue-800 px-2 py-1 rounded border border-blue-200 hover:bg-blue-50"
                          >
                            Cambiar plan
                          </button>
                          {s.estado === 'activa' && (
                            <button
                              onClick={() => cambiarEstado({ id: s.id, estado: 'suspendida' })}
                              className="text-xs font-medium text-red-600 hover:text-red-800 px-2 py-1 rounded border border-red-200 hover:bg-red-50"
                            >
                              Suspender
                            </button>
                          )}
                          {s.estado === 'suspendida' && (
                            <button
                              onClick={() => cambiarEstado({ id: s.id, estado: 'activa' })}
                              className="text-xs font-medium text-green-600 hover:text-green-800 px-2 py-1 rounded border border-green-200 hover:bg-green-50"
                            >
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

      {/* Modal cambiar plan */}
      {modalSub && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h2 className="text-lg font-bold text-gray-900">Cambiar plan</h2>
            <p className="text-sm text-gray-500">
              Conductor: <strong>{modalSub.conductores.users.full_name}</strong>
            </p>
            <div className="space-y-2">
              {(['free', 'basico', 'pro'] as PlanTipo[]).map((plan) => (
                <button
                  key={plan}
                  onClick={() => setNuevoPlan(plan)}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-colors ${
                    nuevoPlan === plan ? 'border-gray-900 bg-gray-50' : 'border-gray-200'
                  }`}
                >
                  <span className="font-medium capitalize text-gray-900">{plan}</span>
                  <div className="text-right">
                    <p className="font-bold text-gray-900">{PLAN_PRECIO[plan]}/mes</p>
                    <p className="text-xs text-gray-500">{PLAN_RIDES[plan]} rides</p>
                  </div>
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setModalSub(null)}
                className="flex-1 border border-gray-200 rounded-xl py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                onClick={() => cambiarPlan({ id: modalSub.id, plan: nuevoPlan })}
                disabled={cambiando || nuevoPlan === modalSub.plan_tipo}
                className="flex-1 bg-gray-900 text-white rounded-xl py-2.5 text-sm font-semibold disabled:opacity-40 hover:bg-gray-700"
              >
                {cambiando ? 'Guardando...' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
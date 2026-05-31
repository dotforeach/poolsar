'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Historial de Pagos
// - Todos los pagos procesados por Yappy
// - Filtros por estado, plan, fecha
// - Export CSV con auth header
// =============================================================================
import { useState }  from 'react';
import { useQuery }  from '@tanstack/react-query';
import { fetchApi }  from '../../../lib/fetchApi';

type EstadoPago = 'completado' | 'pendiente' | 'rechazado' | 'cancelado' | 'anulado';

interface Pago {
  id:           string;
  conductor_id: string;
  monto:        number;
  moneda:       string;
  metodo_pago:  string;
  estado:       EstadoPago;
  plan_tipo:    string;
  pasarela:     string;
  referencia:   string | null;
  created_at:   string;
  procesado_en: string | null;
  conductores: {
    users: { full_name: string; email: string };
  };
}

const ESTADO_COLOR: Record<EstadoPago, string> = {
  completado: 'bg-green-100 text-green-700',
  pendiente:  'bg-amber-100 text-amber-700',
  rechazado:  'bg-red-100 text-red-700',
  cancelado:  'bg-gray-100 text-gray-500',
  anulado:    'bg-gray-100 text-gray-500',
};

export default function PagosPage() {
  const [filtroEstado, setFiltroEstado] = useState<EstadoPago | 'todos'>('todos');
  const [filtroPlan,   setFiltroPlan]   = useState('todos');
  const [fechaDesde,   setFechaDesde]   = useState('');
  const [fechaHasta,   setFechaHasta]   = useState('');
  const [busqueda,     setBusqueda]     = useState('');
  const [pagina,       setPagina]       = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['pagos', filtroEstado, filtroPlan, fechaDesde, fechaHasta, pagina],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(pagina), limit: '20' });
      if (filtroEstado !== 'todos') params.set('estado', filtroEstado);
      if (filtroPlan   !== 'todos') params.set('plan',   filtroPlan);
      if (fechaDesde) params.set('desde', fechaDesde);
      if (fechaHasta) params.set('hasta', fechaHasta);
      return fetchApi<{ data: Pago[]; total: number; ingresosTotales: number }>(`/subscriptions/admin/pagos?${params}`);
    },
    refetchInterval: 60_000,
  });

  const pagosFiltrados = (data?.data ?? []).filter(p => {
    if (!busqueda) return true;
    const q = busqueda.toLowerCase();
    return (
      p.conductores.users.full_name.toLowerCase().includes(q) ||
      p.conductores.users.email.toLowerCase().includes(q) ||
      (p.referencia ?? '').toLowerCase().includes(q)
    );
  });

  const descargarCsv = () => {
    const token = document.cookie.split('; ').find(r => r.startsWith('sb-access-token='))?.split('=')[1];
    const params = new URLSearchParams();
    if (filtroEstado !== 'todos') params.set('estado', filtroEstado);
    if (filtroPlan   !== 'todos') params.set('plan',   filtroPlan);
    if (fechaDesde) params.set('desde', fechaDesde);
    if (fechaHasta) params.set('hasta', fechaHasta);

    fetch(`/api/v1/subscriptions/admin/pagos/csv?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.blob())
      .then(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `pagos_poolsar_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
      })
      .catch(() => alert('Error descargando CSV'));
  };

  const totalPaginas = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Historial de Pagos</h1>
          <p className="text-sm text-gray-500">Transacciones procesadas por Yappy PA</p>
        </div>
        <button
          onClick={descargarCsv}
          className="flex items-center gap-2 bg-gray-900 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-gray-700"
        >
          ⬇ Exportar CSV
        </button>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Stats rápidas */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">
              ${Number(data?.ingresosTotales ?? 0).toLocaleString('en', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-sm text-gray-500 mt-1">Ingresos totales</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl font-bold text-gray-900">{data?.total ?? '—'}</p>
            <p className="text-sm text-gray-500 mt-1">Total transacciones</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <p className="text-2xl font-bold text-green-600">
              {(data?.data ?? []).filter(p => p.estado === 'completado').length}
            </p>
            <p className="text-sm text-gray-500 mt-1">Completados (página actual)</p>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap gap-3">
          <input
            type="text"
            placeholder="Buscar conductor, email o referencia..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm flex-1 min-w-48"
          />
          <select
            value={filtroEstado}
            onChange={(e) => { setFiltroEstado(e.target.value as EstadoPago | 'todos'); setPagina(1); }}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="todos">Todos los estados</option>
            <option value="completado">Completado</option>
            <option value="pendiente">Pendiente</option>
            <option value="rechazado">Rechazado</option>
            <option value="cancelado">Cancelado</option>
            <option value="anulado">Anulado</option>
          </select>
          <select
            value={filtroPlan}
            onChange={(e) => { setFiltroPlan(e.target.value); setPagina(1); }}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="todos">Todos los planes</option>
            <option value="free">Free</option>
            <option value="basico">Básico</option>
            <option value="pro">Pro</option>
          </select>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => { setFechaDesde(e.target.value); setPagina(1); }}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
            <span className="text-gray-400 text-sm">→</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => { setFechaHasta(e.target.value); setPagina(1); }}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Tabla */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  {['Fecha', 'Conductor', 'Plan', 'Monto', 'Estado', 'Pasarela', 'Referencia'].map(h => (
                    <th key={h} className="text-left px-4 py-3 font-medium text-gray-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading && (
                  <tr><td colSpan={7} className="text-center py-8 text-gray-400">Cargando...</td></tr>
                )}
                {!isLoading && pagosFiltrados.length === 0 && (
                  <tr><td colSpan={7} className="text-center py-8 text-gray-400">Sin pagos con estos filtros.</td></tr>
                )}
                {pagosFiltrados.map((p) => (
                  <tr key={p.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                      {new Date(p.created_at).toLocaleDateString('es', {
                        day: '2-digit', month: '2-digit', year: '2-digit',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900">{p.conductores.users.full_name}</p>
                      <p className="text-xs text-gray-500">{p.conductores.users.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-medium text-gray-600 capitalize">{p.plan_tipo ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-gray-900">${Number(p.monto).toFixed(2)}</p>
                      <p className="text-xs text-gray-400">{p.moneda}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full ${ESTADO_COLOR[p.estado]}`}>
                        {p.estado}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 capitalize">{p.pasarela}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-400">
                      {p.referencia ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Paginación */}
          {totalPaginas > 1 && (
            <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
              <p className="text-sm text-gray-500">
                Página {pagina} de {totalPaginas} · {data?.total} total
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPagina(p => Math.max(1, p - 1))}
                  disabled={pagina === 1}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
                >
                  ← Anterior
                </button>
                <button
                  onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))}
                  disabled={pagina === totalPaginas}
                  className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50"
                >
                  Siguiente →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
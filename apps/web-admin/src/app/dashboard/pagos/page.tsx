'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Historial de Pagos con dark mode
// =============================================================================
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../../../lib/fetchApi';

type EstadoPago = 'completado' | 'pendiente' | 'rechazado' | 'cancelado' | 'anulado';

interface Pago {
  id: string; conductor_id: string; monto: number; moneda: string;
  metodo_pago: string; estado: EstadoPago; plan_tipo: string;
  pasarela: string; referencia: string | null; created_at: string;
  procesado_en: string | null;
  conductores: { users: { full_name: string; email: string } };
}

const ESTADO_COLOR: Record<EstadoPago, string> = {
  completado: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  pendiente:  'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  rechazado:  'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  cancelado:  'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400',
  anulado:    'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400',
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
    return p.conductores.users.full_name.toLowerCase().includes(q) ||
           p.conductores.users.email.toLowerCase().includes(q) ||
           (p.referencia ?? '').toLowerCase().includes(q);
  });

  const descargarCsv = () => {
    const token = document.cookie.split('; ').find(r => r.startsWith('poolsar-access-token='))?.split('=')[1];
    const params = new URLSearchParams();
    if (filtroEstado !== 'todos') params.set('estado', filtroEstado);
    if (filtroPlan   !== 'todos') params.set('plan',   filtroPlan);
    if (fechaDesde) params.set('desde', fechaDesde);
    if (fechaHasta) params.set('hasta', fechaHasta);
    fetch(`/api/v1/subscriptions/admin/pagos/csv?${params}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.blob()).then(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `pagos_poolsar_${new Date().toISOString().split('T')[0]}.csv`;
        a.click(); URL.revokeObjectURL(a.href);
      }).catch(() => alert('Error descargando CSV'));
  };

  const totalPaginas = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Historial de Pagos</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Transacciones procesadas por Yappy PA</p>
        </div>
        <button onClick={descargarCsv}
          className="flex items-center gap-2 bg-gray-900 dark:bg-gray-700 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-gray-700 dark:hover:bg-gray-600">
          ⬇ Exportar CSV
        </button>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Ingresos totales',        valor: `$${Number(data?.ingresosTotales ?? 0).toLocaleString('en', { minimumFractionDigits: 2 })}`, color: 'text-emerald-600 dark:text-emerald-400' },
            { label: 'Total transacciones',     valor: data?.total ?? '—',  color: 'text-gray-900 dark:text-white' },
            { label: 'Completados (esta página)', valor: (data?.data ?? []).filter(p => p.estado === 'completado').length, color: 'text-green-600 dark:text-green-400' },
          ].map(({ label, valor, color }) => (
            <div key={label} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 text-center">
              <p className={`text-2xl font-bold ${color}`}>{valor}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{label}</p>
            </div>
          ))}
        </div>

        {/* Filtros */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex flex-wrap gap-3">
          <input type="text" placeholder="Buscar conductor, email o referencia..." value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm flex-1 min-w-48 bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
          <select value={filtroEstado} onChange={(e) => { setFiltroEstado(e.target.value as EstadoPago | 'todos'); setPagina(1); }}
            className="border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white">
            <option value="todos">Todos los estados</option>
            <option value="completado">Completado</option>
            <option value="pendiente">Pendiente</option>
            <option value="rechazado">Rechazado</option>
            <option value="cancelado">Cancelado</option>
            <option value="anulado">Anulado</option>
          </select>
          <select value={filtroPlan} onChange={(e) => { setFiltroPlan(e.target.value); setPagina(1); }}
            className="border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white">
            <option value="todos">Todos los planes</option>
            <option value="free">Free</option>
            <option value="basico">Básico</option>
            <option value="pro">Pro</option>
          </select>
          <div className="flex items-center gap-2">
            <input type="date" value={fechaDesde} onChange={(e) => { setFechaDesde(e.target.value); setPagina(1); }}
              className="border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
            <span className="text-gray-400 text-sm">→</span>
            <input type="date" value={fechaHasta} onChange={(e) => { setFechaHasta(e.target.value); setPagina(1); }}
              className="border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
          </div>
        </div>

        {/* Tabla */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-600">
                  {['Fecha', 'Conductor', 'Plan', 'Monto', 'Estado', 'Pasarela', 'Referencia'].map(h => (
                    <th key={h} className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-300">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading && <tr><td colSpan={7} className="text-center py-8 text-gray-400 dark:text-gray-500">Cargando...</td></tr>}
                {!isLoading && pagosFiltrados.length === 0 && <tr><td colSpan={7} className="text-center py-8 text-gray-400 dark:text-gray-500">Sin pagos con estos filtros.</td></tr>}
                {pagosFiltrados.map((p) => (
                  <tr key={p.id} className="border-b border-gray-50 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-4 py-3 text-gray-500 dark:text-gray-400 font-mono text-xs">
                      {new Date(p.created_at).toLocaleDateString('es', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 dark:text-white">{p.conductores.users.full_name}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{p.conductores.users.email}</p>
                    </td>
                    <td className="px-4 py-3"><span className="text-xs font-medium text-gray-600 dark:text-gray-400 capitalize">{p.plan_tipo ?? '—'}</span></td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-gray-900 dark:text-white">${Number(p.monto).toFixed(2)}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500">{p.moneda}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-1 rounded-full ${ESTADO_COLOR[p.estado]}`}>{p.estado}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-gray-400 capitalize">{p.pasarela}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-400 dark:text-gray-500">{p.referencia ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPaginas > 1 && (
            <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between">
              <p className="text-sm text-gray-500 dark:text-gray-400">Página {pagina} de {totalPaginas} · {data?.total} total</p>
              <div className="flex gap-2">
                <button onClick={() => setPagina(p => Math.max(1, p - 1))} disabled={pagina === 1}
                  className="px-3 py-1.5 text-sm border border-gray-200 dark:border-gray-600 rounded-lg disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300">
                  ← Anterior
                </button>
                <button onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))} disabled={pagina === totalPaginas}
                  className="px-3 py-1.5 text-sm border border-gray-200 dark:border-gray-600 rounded-lg disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300">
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
'use client';
// =============================================================================
// poolsar web-empresa — Reportes B2B v0.3.0
// Métricas de uso mensual para el admin RRHH
// =============================================================================
import { useEffect, useState } from 'react';
import { fetchApi }            from '@/lib/fetchApi';

function MetricaCard({ label, valor, sub, color = '#111' }: { label: string; valor: string | number; sub?: string; color?: string }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '18px 20px' }}>
      <p style={{ fontSize: '11px', color: '#9CA3AF', margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>{label}</p>
      <p style={{ fontSize: '24px', fontWeight: 700, color, margin: 0, letterSpacing: '-0.5px' }}>{valor}</p>
      {sub && <p style={{ fontSize: '12px', color: '#9CA3AF', margin: '4px 0 0' }}>{sub}</p>}
    </div>
  );
}

export default function ReportesPage() {
  const [empresa, setEmpresa]   = useState<any>(null);
  const [resumen, setResumen]   = useState<any>(null);
  const [rutas, setRutas]       = useState<any[]>([]);
  const [loading, setLoading]   = useState(true);
  const [mes, setMes]           = useState(() => {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
  });

  const cargar = async (mesSeleccionado: string) => {
    setLoading(true);
    try {
      const emp = await fetchApi<any>('/empresas/mi-empresa');
      setEmpresa(emp);

      const [year, month] = mesSeleccionado.split('-').map(Number);
      const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const ini = fmt(new Date(year, month - 1, 1));
      const fin = fmt(new Date(year, month, 0));

      const [res, r] = await Promise.all([
        fetchApi<any>(`/empresas/${emp.id}/resumen-uso?inicio=${ini}&fin=${fin}`),
        fetchApi<any[]>(`/empresas/${emp.id}/rutas?soloActivas=false`),
      ]);
      setResumen(Array.isArray(res) ? res[0] : res);
      setRutas(r ?? []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { cargar(mes); }, []);

  const handleMes = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMes(e.target.value);
    cargar(e.target.value);
  };

  const tasaCumplimiento = resumen?.tasa_cumplimiento_pct ?? 0;
  const colorTasa = tasaCumplimiento >= 90 ? '#059669' : tasaCumplimiento >= 70 ? '#D97706' : '#EF4444';

  if (loading) return <div style={{ padding: '32px', color: '#9CA3AF', fontSize: '14px' }}>Cargando...</div>;

  return (
    <div style={{ padding: '32px', maxWidth: '1100px' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#111', margin: '0 0 4px', letterSpacing: '-0.3px' }}>Reportes de uso</h1>
          <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0 }}>{empresa?.razon_social}</p>
        </div>
        <div>
          <label style={{ fontSize: '12px', color: '#6B7280', display: 'block', marginBottom: '4px' }}>Período</label>
          <input type="month" value={mes} onChange={handleMes}
            style={{ padding: '8px 12px', border: '1px solid #E5E7EB', borderRadius: '8px', fontSize: '13px', outline: 'none' }} />
        </div>
      </div>

      {/* Métricas principales */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '24px' }}>
        <MetricaCard label="Ejecuciones totales"    valor={resumen?.total_ejecuciones ?? 0}        color="#111" />
        <MetricaCard label="Completadas"             valor={resumen?.ejecuciones_completadas ?? 0}  color="#059669" />
        <MetricaCard label="Canceladas"              valor={resumen?.ejecuciones_canceladas ?? 0}   color="#EF4444" />
        <MetricaCard label="Pasajeros transportados" valor={resumen?.total_pasajeros ?? 0}          color="#2563EB" />
      </div>

      {/* Tasa de cumplimiento */}
      <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '20px 24px', marginBottom: '20px' }}>
        <p style={{ fontSize: '12px', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500, margin: '0 0 16px' }}>
          Tasa de cumplimiento del período
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <p style={{ fontSize: '48px', fontWeight: 700, color: colorTasa, margin: 0, letterSpacing: '-1px' }}>
            {Number(tasaCumplimiento).toFixed(1)}%
          </p>
          <div style={{ flex: 1 }}>
            <div style={{ height: '8px', background: '#F3F4F6', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${Math.min(tasaCumplimiento, 100)}%`, background: colorTasa, borderRadius: '4px', transition: 'width 0.3s' }} />
            </div>
            <p style={{ fontSize: '12px', color: '#9CA3AF', margin: '6px 0 0' }}>
              {resumen?.ejecuciones_completadas ?? 0} de {resumen?.total_ejecuciones ?? 0} viajes completados
            </p>
          </div>
        </div>
      </div>

      {/* Rutas del período */}
      <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden', marginBottom: '20px' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #F3F4F6' }}>
          <p style={{ fontSize: '14px', fontWeight: 600, color: '#111', margin: 0 }}>Rutas del período</p>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ background: '#F9FAFB' }}>
              {['Ruta', 'Horario', 'Días', 'Capacidad', 'Conductor', 'Estado'].map(h => (
                <th key={h} style={{ textAlign: 'left', padding: '10px 16px', fontSize: '11px', fontWeight: 600, color: '#6B7280', borderBottom: '1px solid #E5E7EB', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rutas.length === 0 ? (
              <tr><td colSpan={6} style={{ padding: '32px', textAlign: 'center', color: '#D1D5DB' }}>Sin rutas</td></tr>
            ) : rutas.map((r: any) => {
              const conductor = r.conductores?.users;
              const DIAS = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
              return (
                <tr key={r.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                  <td style={{ padding: '12px 16px' }}>
                    <p style={{ fontWeight: 600, color: '#111', margin: 0 }}>{r.nombre}</p>
                    {r.codigo && <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{r.codigo}</p>}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#6B7280' }}>{r.hora_salida?.slice(0,5)}</td>
                  <td style={{ padding: '12px 16px', color: '#6B7280', fontSize: '12px' }}>
                    {r.dias_semana?.map((d: number) => DIAS[d]).join(' · ')}
                  </td>
                  <td style={{ padding: '12px 16px', color: '#374151' }}>{r.capacidad_maxima} pax</td>
                  <td style={{ padding: '12px 16px', color: '#374151' }}>
                    {conductor ? conductor.full_name : <span style={{ color: '#D1D5DB' }}>Sin asignar</span>}
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px',
                      background: r.estado === 'activa' ? '#D1FAE5' : r.estado === 'pausada' ? '#FEF3C7' : '#F3F4F6',
                      color: r.estado === 'activa' ? '#065F46' : r.estado === 'pausada' ? '#92400E' : '#6B7280' }}>
                      {r.estado}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Nota exportar */}
      <div style={{ background: '#F9FAFB', borderRadius: '10px', padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <p style={{ fontSize: '13px', color: '#6B7280', margin: 0 }}>
          Estos datos se usan automáticamente para calcular la factura mensual.
        </p>
        <button onClick={() => {
          const csv = [
            'Métrica,Valor',
            `Ejecuciones totales,${resumen?.total_ejecuciones ?? 0}`,
            `Completadas,${resumen?.ejecuciones_completadas ?? 0}`,
            `Canceladas,${resumen?.ejecuciones_canceladas ?? 0}`,
            `Pasajeros transportados,${resumen?.total_pasajeros ?? 0}`,
            `Tasa de cumplimiento,${Number(tasaCumplimiento).toFixed(1)}%`,
          ].join('\n');
          const blob = new Blob([csv], { type: 'text/csv' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `reporte-${mes}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        }}
          style={{ padding: '7px 14px', background: '#111', color: '#fff', border: 'none', borderRadius: '7px', fontSize: '12px', cursor: 'pointer' }}>
          ↓ Exportar CSV
        </button>
      </div>
    </div>
  );
}

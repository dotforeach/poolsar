'use client';
import { useEmpresa }          from '@/lib/empresaContext';
// =============================================================================
// poolsar web-empresa — Dashboard principal B2B v0.3.0
// Panel RRHH: resumen de empresa, rutas activas, empleados, facturas pendientes
// =============================================================================
import { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/fetchApi';

interface Stat { label: string; valor: string | number; sub?: string; color?: string; }

function StatCard({ label, valor, sub, color = '#111' }: Stat) {
    return (
        <div style={{
            background: '#fff',
            border: '1px solid #E5E7EB',
            borderRadius: '12px',
            padding: '20px 22px',
        }}>
            <p style={{ fontSize: '12px', color: '#9CA3AF', margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500 }}>
                {label}
            </p>
            <p style={{ fontSize: '26px', fontWeight: 700, color, margin: 0, letterSpacing: '-0.5px' }}>
                {valor}
            </p>
            {sub && <p style={{ fontSize: '12px', color: '#9CA3AF', margin: '4px 0 0' }}>{sub}</p>}
        </div>
    );
}

export default function DashboardPage() {
    const [empresa, setEmpresa] = useState<any>(null);
    const [rutas, setRutas] = useState<any[]>([]);
    const [empleados, setEmpleados] = useState<any[]>([]);
    const [facturas, setFacturas] = useState<any[]>([]);
    const [resumen, setResumen] = useState<any>(null);
    const [loading, setLoading] = useState(true);
  const { setNombre } = useEmpresa();

    console.log('API URL:', process.env['NEXT_PUBLIC_API_URL']);
    useEffect(() => {
        async function load() {
            try {
                const emp = await fetchApi<any>('/empresas/mi-empresa');
                setEmpresa(emp);
        setNombre(emp.razon_social ?? '');

                const [r, e, f] = await Promise.all([
                    fetchApi<any[]>(`/empresas/${emp.id}/rutas`),
                    fetchApi<any[]>(`/empresas/${emp.id}/empleados`),
                    fetchApi<any[]>(`/empresas/${emp.id}/facturas`),
                ]);
                setRutas(r ?? []);
                setEmpleados(e ?? []);
                setFacturas(f ?? []);

                const hoy = new Date();
                const ini = new Date(hoy.getFullYear(), hoy.getMonth(), 1).toISOString().split('T')[0];
                const fin = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).toISOString().split('T')[0];
                const res = await fetchApi<any>(`/empresas/${emp.id}/resumen-uso?inicio=${ini}&fin=${fin}`);
                setResumen(res?.[0] ?? null);
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, []);

    const facturasPendientes = facturas.filter(f => f.estado === 'emitida' || f.estado === 'borrador');

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#9CA3AF', fontSize: '14px' }}>
            Cargando...
        </div>
    );

    return (
        <div style={{ padding: '32px', maxWidth: '1100px' }}>

            {/* Header */}
            <div style={{ marginBottom: '28px' }}>
                <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#111', margin: '0 0 4px', letterSpacing: '-0.3px' }}>
                    {empresa?.razon_social ?? 'Mi empresa'}
                </h1>
                <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0 }}>
                    RUC {empresa?.ruc}-{empresa?.dv} · {empresa?.email_facturacion}
                </p>
            </div>

            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', marginBottom: '28px' }}>
                <a href="/dashboard/empleados" style={{ textDecoration: 'none' }}>
                  <StatCard label="Empleados activos" valor={empleados.length} color="#111827" sub="ver todos →" />
                </a>
                <a href="/dashboard/rutas" style={{ textDecoration: 'none' }}>
                  <StatCard label="Rutas activas" valor={rutas.length} color="#2563EB" sub="ver todas →" />
                </a>
                <a href="/dashboard/rutas" style={{ textDecoration: 'none' }}>
                  <StatCard label="Viajes este mes" valor={resumen?.total_ejecuciones ?? 0} color="#059669" sub="ver programación →" />
                </a>
                <a href="/dashboard/facturas" style={{ textDecoration: 'none' }}>
                <StatCard
                    label="Facturas pendientes"
                    valor={facturasPendientes.length}
                    color={facturasPendientes.length > 0 ? '#D97706' : '#059669'}
                    sub={facturasPendientes.length > 0 ? 'requieren atención' : 'al día'}
                />
                </a>
            </div>

            {/* Cumplimiento */}
            {resumen && (
                <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '20px 24px', marginBottom: '20px' }}>
                    <p style={{ fontSize: '12px', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 500, margin: '0 0 14px' }}>
                        Cumplimiento del mes
                    </p>
                    <div style={{ display: 'flex', gap: '40px' }}>
                        {[
                            { label: 'Completados', valor: resumen.ejecuciones_completadas ?? 0, color: '#059669' },
                            { label: 'Cancelados', valor: resumen.ejecuciones_canceladas ?? 0, color: '#EF4444' },
                            { label: 'Pasajeros', valor: resumen.total_pasajeros ?? 0, color: '#2563EB' },
                            { label: 'Tasa', valor: `${resumen.tasa_cumplimiento_pct ?? 0}%`, color: '#111' },
                        ].map(s => (
                            <div key={s.label}>
                                <p style={{ fontSize: '22px', fontWeight: 700, color: s.color, margin: '0 0 2px' }}>{s.valor}</p>
                                <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>{s.label}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>

                {/* Rutas recientes */}
                <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden' }}>
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <p style={{ fontSize: '14px', fontWeight: 600, color: '#111', margin: 0 }}>Rutas activas</p>
                        <a href="/dashboard/rutas" style={{ fontSize: '12px', color: '#2563EB', textDecoration: 'none' }}>Ver todas →</a>
                    </div>
                    {rutas.length === 0 ? (
                        <div style={{ padding: '32px 20px', textAlign: 'center', color: '#D1D5DB', fontSize: '13px' }}>
                            Sin rutas configuradas aún
                        </div>
                    ) : (
                        <div>
                            {rutas.slice(0, 4).map((r: any) => (
                                <div key={r.id} style={{ padding: '12px 20px', borderBottom: '1px solid #F9FAFB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <p style={{ fontSize: '13px', fontWeight: 600, color: '#111', margin: '0 0 2px' }}>{r.nombre}</p>
                                        <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>
                                            {r.hora_salida?.slice(0, 5)} · {r.dias_semana?.length ?? 0} días/sem · {r.capacidad_maxima} pasajeros
                                        </p>
                                    </div>
                                    <span style={{
                                        fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px',
                                        background: r.estado === 'activa' ? '#D1FAE5' : '#FEF3C7',
                                        color: r.estado === 'activa' ? '#065F46' : '#92400E',
                                    }}>
                                        {r.estado}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Facturas recientes */}
                <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden' }}>
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <p style={{ fontSize: '14px', fontWeight: 600, color: '#111', margin: 0 }}>Facturas recientes</p>
                        <a href="/dashboard/facturas" style={{ fontSize: '12px', color: '#2563EB', textDecoration: 'none' }}>Ver todas →</a>
                    </div>
                    {facturas.length === 0 ? (
                        <div style={{ padding: '32px 20px', textAlign: 'center', color: '#D1D5DB', fontSize: '13px' }}>
                            Sin facturas aún
                        </div>
                    ) : (
                        <div>
                            {facturas.slice(0, 4).map((f: any) => {
                                const colorMap: Record<string, { bg: string; c: string }> = {
                                    borrador: { bg: '#F3F4F6', c: '#6B7280' },
                                    emitida: { bg: '#FEF3C7', c: '#92400E' },
                                    pagada: { bg: '#D1FAE5', c: '#065F46' },
                                    anulada: { bg: '#FEE2E2', c: '#991B1B' },
                                    vencida: { bg: '#FEE2E2', c: '#991B1B' },
                                };
                                const col = colorMap[f.estado] ?? colorMap.borrador;
                                return (
                                    <div key={f.id} style={{ padding: '12px 20px', borderBottom: '1px solid #F9FAFB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <p style={{ fontSize: '13px', fontWeight: 600, color: '#111', margin: '0 0 2px' }}>
                                                {f.numero_factura ?? 'Borrador'}
                                            </p>
                                            <p style={{ fontSize: '12px', color: '#9CA3AF', margin: 0 }}>
                                                ${Number(f.total).toFixed(2)} · vence {f.fecha_vencimiento?.slice(0, 10)}
                                            </p>
                                        </div>
                                        <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px', background: col.bg, color: col.c }}>
                                            {f.estado}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
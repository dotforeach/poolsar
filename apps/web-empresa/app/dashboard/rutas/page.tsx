'use client';
// =============================================================================
// poolsar web-empresa — Rutas v0.3.0
// Gestión de rutas fijas corporativas con paradas y conductores asignados
// =============================================================================
import { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/fetchApi';

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export default function RutasPage() {
    const [empresa, setEmpresa] = useState<any>(null);
    const [rutas, setRutas] = useState<any[]>([]);
    const [rutaSeleccionada, setRuta] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            try {
                const emp = await fetchApi<any>('/empresas/mi-empresa');
                setEmpresa(emp);
                const r = await fetchApi<any[]>(`/empresas/${emp.id}/rutas?soloActivas=false`);
                setRutas(r ?? []);
            } catch (e) { console.error(e); }
            finally { setLoading(false); }
        }
        load();
    }, []);

    const verDetalle = async (ruta: any) => {
        try {
            const detalle = await fetchApi<any>(`/empresas/${empresa.id}/rutas/${ruta.id}`);
            setRuta(detalle);
        } catch { setRuta(ruta); }
    };

    if (loading) return <div style={{ padding: '32px', color: '#9CA3AF', fontSize: '14px' }}>Cargando...</div>;

    return (
        <div style={{ padding: '32px', maxWidth: '1100px' }}>

            {/* Header */}
            <div style={{ marginBottom: '28px' }}>
                <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#111', margin: '0 0 4px', letterSpacing: '-0.3px' }}>
                    Rutas fijas
                </h1>
                <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0 }}>
                    {rutas.filter(r => r.estado === 'activa').length} activas de {rutas.length} totales
                </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: rutaSeleccionada ? '1fr 360px' : '1fr', gap: '16px' }}>

                {/* Lista de rutas */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {rutas.length === 0 ? (
                        <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', padding: '48px', textAlign: 'center', color: '#D1D5DB', fontSize: '14px' }}>
                            Sin rutas configuradas. Contacta a poolsar para agregar rutas.
                        </div>
                    ) : rutas.map((r: any) => {
                        const conductor = r.conductores?.users;
                        const vehiculo = r.vehiculos;
                        const seleccionada = rutaSeleccionada?.id === r.id;
                        return (
                            <div
                                key={r.id}
                                onClick={() => verDetalle(r)}
                                style={{
                                    background: '#fff',
                                    border: `1px solid ${seleccionada ? '#2563EB' : '#E5E7EB'}`,
                                    borderRadius: '12px',
                                    padding: '18px 20px',
                                    cursor: 'pointer',
                                    transition: 'border-color 0.12s',
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                                    <div>
                                        <p style={{ fontSize: '14px', fontWeight: 600, color: '#111', margin: '0 0 3px' }}>{r.nombre}</p>
                                        {r.codigo && <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{r.codigo}</p>}
                                    </div>
                                    <span style={{
                                        fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px',
                                        background: r.estado === 'activa' ? '#D1FAE5' : r.estado === 'pausada' ? '#FEF3C7' : '#F3F4F6',
                                        color: r.estado === 'activa' ? '#065F46' : r.estado === 'pausada' ? '#92400E' : '#6B7280',
                                    }}>
                                        {r.estado}
                                    </span>
                                </div>

                                <div style={{ display: 'flex', gap: '20px', fontSize: '12px', color: '#6B7280' }}>
                                    <span>⏰ {r.hora_salida?.slice(0, 5)}</span>
                                    <span>👥 {r.capacidad_maxima} pasajeros</span>
                                    <span>
                                        {r.dias_semana?.map((d: number) => DIAS[d]).join(' · ')}
                                    </span>
                                </div>

                                {(conductor || vehiculo) && (
                                    <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #F3F4F6', display: 'flex', gap: '16px', fontSize: '12px', color: '#9CA3AF' }}>
                                        {conductor && <span>🚗 {conductor.full_name}</span>}
                                        {vehiculo && <span>{vehiculo.marca} {vehiculo.modelo} · {vehiculo.placa}</span>}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* Panel detalle */}
                {rutaSeleccionada && (
                    <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden', alignSelf: 'start' }}>
                        <div style={{ padding: '16px 20px', borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <p style={{ fontSize: '14px', fontWeight: 600, color: '#111', margin: 0 }}>Paradas</p>
                            <button onClick={() => setRuta(null)} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '16px', color: '#9CA3AF' }}>✕</button>
                        </div>

                        <div style={{ padding: '16px 20px' }}>
                            {/* Info ruta */}
                            <div style={{ marginBottom: '16px', padding: '12px', background: '#F9FAFB', borderRadius: '8px' }}>
                                <p style={{ fontSize: '13px', fontWeight: 600, color: '#111', margin: '0 0 6px' }}>{rutaSeleccionada.nombre}</p>
                                <div style={{ fontSize: '12px', color: '#6B7280', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                    <span>Salida: {rutaSeleccionada.hora_salida?.slice(0, 5)}</span>
                                    <span>Días: {rutaSeleccionada.dias_semana?.map((d: number) => DIAS[d]).join(', ')}</span>
                                    {rutaSeleccionada.duracion_estimada_min && <span>Duración estimada: {rutaSeleccionada.duracion_estimada_min} min</span>}
                                </div>
                            </div>

                            {/* Paradas */}
                            {(rutaSeleccionada.paradas_ruta ?? []).length === 0 ? (
                                <p style={{ fontSize: '13px', color: '#D1D5DB', textAlign: 'center', padding: '20px 0' }}>
                                    Sin paradas configuradas
                                </p>
                            ) : (
                                <div>
                                    {[...(rutaSeleccionada.paradas_ruta ?? [])].sort((a: any, b: any) => a.orden - b.orden).map((p: any, i: number, arr: any[]) => (
                                        <div key={p.id} style={{ display: 'flex', gap: '12px', marginBottom: i < arr.length - 1 ? '0' : '0' }}>
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                                                <div style={{
                                                    width: '24px', height: '24px', borderRadius: '50%',
                                                    background: p.es_origen ? '#111' : p.es_destino ? '#EF4444' : '#E5E7EB',
                                                    color: p.es_origen || p.es_destino ? '#fff' : '#6B7280',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    fontSize: '11px', fontWeight: 700, flexShrink: 0,
                                                }}>
                                                    {p.orden}
                                                </div>
                                                {i < arr.length - 1 && <div style={{ width: '1px', height: '28px', background: '#E5E7EB', margin: '2px 0' }} />}
                                            </div>
                                            <div style={{ paddingBottom: i < arr.length - 1 ? '8px' : '0' }}>
                                                <p style={{ fontSize: '13px', fontWeight: 600, color: '#111', margin: '0 0 2px' }}>{p.nombre}</p>
                                                <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{p.direccion}</p>
                                                {p.tiempo_desde_anterior_min > 0 && (
                                                    <p style={{ fontSize: '11px', color: '#D1D5DB', margin: '2px 0 0' }}>+{p.tiempo_desde_anterior_min} min</p>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
'use client';
// =============================================================================
// poolsar web-empresa — Empleados v0.3.0
// Gestión de empleados registrados en la empresa
// =============================================================================
import { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/fetchApi';

export default function EmpleadosPage() {
    const [empresa, setEmpresa] = useState<any>(null);
    const [empleados, setEmpleados] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [busqueda, setBusqueda] = useState('');

    useEffect(() => {
        async function load() {
            try {
                const emp = await fetchApi<any>('/empresas/mi-empresa');
                setEmpresa(emp);
                const e = await fetchApi<any[]>(`/empresas/${emp.id}/empleados`);
                setEmpleados(e ?? []);
            } catch (e) { console.error(e); }
            finally { setLoading(false); }
        }
        load();
    }, []);

    const filtrados = empleados.filter(e => {
        const u = e.users ?? {};
        const q = busqueda.toLowerCase();
        return !q || u.full_name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || e.departamento?.toLowerCase().includes(q);
    });

    if (loading) return <div style={{ padding: '32px', color: '#9CA3AF', fontSize: '14px' }}>Cargando...</div>;

    return (
        <div style={{ padding: '32px', maxWidth: '1100px' }}>

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px' }}>
                <div>
                    <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#111', margin: '0 0 4px', letterSpacing: '-0.3px' }}>
                        Empleados
                    </h1>
                    <p style={{ fontSize: '13px', color: '#9CA3AF', margin: 0 }}>
                        {empleados.length} empleados registrados
                    </p>
                </div>
            </div>

            {/* Búsqueda */}
            <div style={{ marginBottom: '20px' }}>
                <input
                    type="text"
                    placeholder="Buscar por nombre, email o departamento..."
                    value={busqueda}
                    onChange={e => setBusqueda(e.target.value)}
                    style={{
                        width: '320px',
                        padding: '9px 14px',
                        border: '1px solid #E5E7EB',
                        borderRadius: '8px',
                        fontSize: '13px',
                        color: '#111',
                        outline: 'none',
                    }}
                />
            </div>

            {/* Tabla */}
            <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                        <tr style={{ background: '#F9FAFB' }}>
                            {['Empleado', 'Email', 'Departamento', 'Turno', 'Puede reservar', 'Estado'].map(h => (
                                <th key={h} style={{ textAlign: 'left', padding: '12px 20px', fontSize: '12px', fontWeight: 600, color: '#6B7280', borderBottom: '1px solid #E5E7EB', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                    {h}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {filtrados.length === 0 ? (
                            <tr>
                                <td colSpan={6} style={{ padding: '40px', textAlign: 'center', color: '#D1D5DB', fontSize: '14px' }}>
                                    {busqueda ? 'Sin resultados para esa búsqueda' : 'Sin empleados registrados aún'}
                                </td>
                            </tr>
                        ) : filtrados.map((emp: any) => {
                            const u = emp.users ?? {};
                            return (
                                <tr key={emp.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                                    <td style={{ padding: '14px 20px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <div style={{
                                                width: '30px', height: '30px', borderRadius: '50%',
                                                background: '#111', color: '#fff',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                fontSize: '12px', fontWeight: 700, flexShrink: 0,
                                            }}>
                                                {(u.full_name ?? '?').charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <p style={{ fontWeight: 600, color: '#111', margin: 0 }}>{u.full_name ?? '—'}</p>
                                                {emp.codigo_empleado && <p style={{ fontSize: '11px', color: '#9CA3AF', margin: 0 }}>{emp.codigo_empleado}</p>}
                                            </div>
                                        </div>
                                    </td>
                                    <td style={{ padding: '14px 20px', color: '#6B7280' }}>{u.email ?? '—'}</td>
                                    <td style={{ padding: '14px 20px', color: '#374151' }}>{emp.departamento ?? '—'}</td>
                                    <td style={{ padding: '14px 20px' }}>
                                        {emp.turno ? (
                                            <span style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px', background: '#EFF6FF', color: '#1D4ED8' }}>
                                                {emp.turno}
                                            </span>
                                        ) : <span style={{ color: '#D1D5DB' }}>—</span>}
                                    </td>
                                    <td style={{ padding: '14px 20px' }}>
                                        <span style={{
                                            fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px',
                                            background: emp.puede_reservar ? '#D1FAE5' : '#FEE2E2',
                                            color: emp.puede_reservar ? '#065F46' : '#991B1B',
                                        }}>
                                            {emp.puede_reservar ? 'Sí' : 'No'}
                                        </span>
                                    </td>
                                    <td style={{ padding: '14px 20px' }}>
                                        <span style={{
                                            fontSize: '11px', fontWeight: 600, padding: '3px 8px', borderRadius: '100px',
                                            background: emp.activo ? '#D1FAE5' : '#F3F4F6',
                                            color: emp.activo ? '#065F46' : '#6B7280',
                                        }}>
                                            {emp.activo ? 'Activo' : 'Inactivo'}
                                        </span>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
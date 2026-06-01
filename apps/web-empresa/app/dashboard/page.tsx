'use client';
// =============================================================================
// poolsar web-empresa — Dashboard principal
// Resumen de la organización: conductores, rides, suscripción
// =============================================================================
import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '@/lib/fetchApi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient();

function DashboardContent() {
    const { data: org } = useQuery({
        queryKey: ['empresa', 'resumen'],
        queryFn: () => fetchApi('/planes/mi-organizacion'),
        refetchInterval: 60_000,
    });

    const conductores = org?.organizacion_conductores ?? [];
    const planTipo = org?.plan_tipo ?? 'equipo';
    const planLimite = planTipo === 'empresa' ? 15 : 5;
    const planPrecio = planTipo === 'empresa' ? 120 : 60;

    const stats = [
        { label: 'Conductores activos', valor: conductores.length, color: '#2563EB' },
        { label: 'Cupos disponibles', valor: planLimite - conductores.length, color: '#059669' },
        { label: 'Plan actual', valor: planTipo.charAt(0).toUpperCase() + planTipo.slice(1), color: '#111827' },
        { label: 'Costo mensual', valor: `$${planPrecio}`, color: '#D97706' },
    ];

    return (
        <div style={{ padding: '32px' }}>
            {/* Header */}
            <div style={{ marginBottom: '32px' }}>
                <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#111827', marginBottom: '4px' }}>
                    Resumen de tu organización
                </h1>
                <p style={{ fontSize: '14px', color: '#6B7280' }}>
                    {org?.nombre ?? 'Cargando...'} · Plan {planTipo}
                </p>
            </div>

            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '32px' }}>
                {stats.map(s => (
                    <div key={s.label} style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '14px', padding: '20px' }}>
                        <p style={{ fontSize: '13px', color: '#6B7280', marginBottom: '8px' }}>{s.label}</p>
                        <p style={{ fontSize: '28px', fontWeight: 800, color: s.color }}>{s.valor}</p>
                    </div>
                ))}
            </div>

            {/* Conductores recientes */}
            <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '14px', overflow: 'hidden' }}>
                <div style={{ padding: '20px 24px', borderBottom: '1px solid #E5E7EB', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ fontSize: '16px', fontWeight: 700, color: '#111827' }}>Conductores afiliados</h2>
                    <a href="/dashboard/conductores" style={{ fontSize: '13px', color: '#2563EB', textDecoration: 'none', fontWeight: 600 }}>Ver todos →</a>
                </div>
                {conductores.length === 0 ? (
                    <div style={{ padding: '40px', textAlign: 'center', color: '#9CA3AF' }}>
                        <p style={{ fontSize: '16px', marginBottom: '8px' }}>Sin conductores afiliados aún</p>
                        <p style={{ fontSize: '14px' }}>Contacta a poolsar para agregar conductores a tu plan.</p>
                    </div>
                ) : (
                    <table style={{ width: '100%', fontSize: '14px', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ background: '#F9FAFB' }}>
                                {['Conductor', 'Email', 'Rating', 'Rides totales', 'Estado'].map(h => (
                                    <th key={h} style={{ textAlign: 'left', padding: '12px 24px', fontSize: '13px', fontWeight: 600, color: '#6B7280', borderBottom: '1px solid #E5E7EB' }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {conductores.slice(0, 5).map((oc: Record<string, unknown>) => {
                                const c = oc['conductores'] as Record<string, unknown> ?? {};
                                const user = c['users'] as Record<string, string> ?? {};
                                return (
                                    <tr key={String(oc['conductor_id'])} style={{ borderBottom: '1px solid #F3F4F6' }}>
                                        <td style={{ padding: '14px 24px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#111827', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: 700 }}>
                                                    {(user['full_name'] ?? '?').charAt(0)}
                                                </div>
                                                <span style={{ fontWeight: 600, color: '#111827' }}>{user['full_name'] ?? '—'}</span>
                                            </div>
                                        </td>
                                        <td style={{ padding: '14px 24px', color: '#6B7280' }}>{user['email'] ?? '—'}</td>
                                        <td style={{ padding: '14px 24px' }}>
                                            <span style={{ color: '#D97706', fontWeight: 700 }}>★ {Number(c['rating_promedio'] ?? 0).toFixed(1)}</span>
                                        </td>
                                        <td style={{ padding: '14px 24px', color: '#374151' }}>{String(c['rides_completados_total'] ?? 0)}</td>
                                        <td style={{ padding: '14px 24px' }}>
                                            <span style={{ background: '#D1FAE5', color: '#065F46', fontSize: '12px', fontWeight: 600, padding: '4px 10px', borderRadius: '100px' }}>Activo</span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Aviso plan */}
            {conductores.length >= planLimite && (
                <div style={{ background: '#FEF3C7', border: '1px solid #FDE68A', borderRadius: '12px', padding: '16px 20px', marginTop: '16px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <span style={{ fontSize: '20px' }}>⚠️</span>
                    <div>
                        <p style={{ fontSize: '14px', fontWeight: 700, color: '#92400E', marginBottom: '4px' }}>Has alcanzado el límite de tu plan</p>
                        <p style={{ fontSize: '13px', color: '#78350F' }}>Tu plan {planTipo} permite hasta {planLimite} conductores. Contacta a poolsar para hacer upgrade.</p>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function DashboardPage() {
    return (
        <QueryClientProvider client={queryClient}>
            <DashboardContent />
        </QueryClientProvider>
    );
}
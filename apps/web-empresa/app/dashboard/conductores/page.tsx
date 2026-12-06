'use client';
// =============================================================================
// poolsar web-empresa — Conductores
// Lista de conductores afiliados con detalle de score y rides
// =============================================================================
import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '@/lib/fetchApi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

interface MiOrganizacion {
  plan_tipo?: string;
  organizacion_conductores?: Record<string, unknown>[];
}

const queryClient = new QueryClient();

function ConductoresContent() {
    const { data: org, isLoading } = useQuery({
        queryKey: ['empresa', 'conductores'],
        queryFn: () => fetchApi<MiOrganizacion>('/planes/mi-organizacion'),
        refetchInterval: 60_000,
    });

    const conductores = org?.organizacion_conductores ?? [];

    const getScoreColor = (score: number) =>
        score >= 85 ? '#059669' : score >= 70 ? '#D97706' : '#DC2626';

    const getScoreBg = (score: number) =>
        score >= 85 ? '#D1FAE5' : score >= 70 ? '#FEF3C7' : '#FEE2E2';

    return (
        <div style={{ padding: '32px' }}>
            <div style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#111827', marginBottom: '4px' }}>Conductores afiliados</h1>
                    <p style={{ fontSize: '14px', color: '#6B7280' }}>{conductores.length} conductor{conductores.length !== 1 ? 'es' : ''} en tu plan</p>
                </div>
                <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '10px', padding: '12px 16px' }}>
                    <p style={{ fontSize: '13px', color: '#1E40AF', fontWeight: 600 }}>¿Necesitas agregar conductores?</p>
                    <p style={{ fontSize: '12px', color: '#3B82F6', marginTop: '2px' }}>Contacta a soporte poolsar</p>
                </div>
            </div>

            {isLoading ? (
                <p style={{ textAlign: 'center', color: '#9CA3AF', padding: '40px' }}>Cargando...</p>
            ) : conductores.length === 0 ? (
                <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '14px', padding: '60px', textAlign: 'center' }}>
                    <p style={{ fontSize: '18px', fontWeight: 700, color: '#374151', marginBottom: '8px' }}>Sin conductores afiliados</p>
                    <p style={{ fontSize: '14px', color: '#9CA3AF' }}>Contacta a poolsar para agregar conductores a tu organización.</p>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '12px' }}>
                    {conductores.map((oc: Record<string, unknown>) => {
                        const c = oc['conductores'] as Record<string, unknown> ?? {};
                        const user = c['users'] as Record<string, string> ?? {};
                        const score = Number(c['driving_score'] ?? 0);

                        return (
                            <div key={String(oc['conductor_id'])} style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: '14px', padding: '20px', display: 'flex', alignItems: 'center', gap: '20px' }}>
                                {/* Avatar */}
                                <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#111827', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', fontWeight: 700, flexShrink: 0 }}>
                                    {(user['full_name'] ?? '?').charAt(0)}
                                </div>

                                {/* Info */}
                                <div style={{ flex: 1 }}>
                                    <p style={{ fontWeight: 700, fontSize: '15px', color: '#111827', marginBottom: '2px' }}>{user['full_name'] ?? '—'}</p>
                                    <p style={{ fontSize: '13px', color: '#6B7280' }}>{user['email'] ?? '—'}</p>
                                    {user['phone'] && (
                                        <a href={`tel:${user['phone']}`} style={{ fontSize: '12px', color: '#059669', textDecoration: 'none', fontWeight: 600 }}>
                                            📞 {user['phone']}
                                        </a>
                                    )}
                                </div>

                                {/* Stats */}
                                <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
                                    <div style={{ textAlign: 'center' }}>
                                        <p style={{ fontSize: '11px', color: '#9CA3AF', marginBottom: '4px' }}>Rating</p>
                                        <p style={{ fontSize: '16px', fontWeight: 700, color: '#D97706' }}>★ {Number(c['rating_promedio'] ?? 0).toFixed(1)}</p>
                                    </div>
                                    <div style={{ textAlign: 'center' }}>
                                        <p style={{ fontSize: '11px', color: '#9CA3AF', marginBottom: '4px' }}>Rides</p>
                                        <p style={{ fontSize: '16px', fontWeight: 700, color: '#111827' }}>{String(c['rides_completados_total'] ?? 0)}</p>
                                    </div>
                                    <div style={{ textAlign: 'center' }}>
                                        <p style={{ fontSize: '11px', color: '#9CA3AF', marginBottom: '4px' }}>Score manejo</p>
                                        <div style={{ background: getScoreBg(score), borderRadius: '8px', padding: '4px 12px' }}>
                                            <p style={{ fontSize: '16px', fontWeight: 800, color: getScoreColor(score) }}>{score.toFixed(0)}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Score badge */}
                                <div>
                                    {score < 70 && (
                                        <div style={{ background: '#FEE2E2', border: '1px solid #FECACA', borderRadius: '8px', padding: '8px 12px', maxWidth: '160px' }}>
                                            <p style={{ fontSize: '12px', color: '#991B1B', fontWeight: 600 }}>⚠️ Score bajo</p>
                                            <p style={{ fontSize: '11px', color: '#B91C1C' }}>Revisar telemetría</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function ConductoresPage() {
    return (
        <QueryClientProvider client={queryClient}>
            <ConductoresContent />
        </QueryClientProvider>
    );
}
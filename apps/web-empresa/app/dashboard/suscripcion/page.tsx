'use client';
// =============================================================================
// poolsar web-empresa — Suscripción
// Estado del plan, historial de pagos y opciones de upgrade
// =============================================================================
import { useQuery }  from '@tanstack/react-query';
import { fetchApi }  from '@/lib/fetchApi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

interface MiOrganizacion {
  plan_tipo?: string;
  organizacion_conductores?: Record<string, unknown>[];
}

const queryClient = new QueryClient();

function SuscripcionContent() {
  const { data: org } = useQuery({
    queryKey: ['empresa', 'suscripcion'],
    queryFn:  () => fetchApi<MiOrganizacion>('/planes/mi-organizacion'),
  });

  const planTipo   = org?.plan_tipo ?? 'equipo';
  const planPrecio = planTipo === 'empresa' ? 120 : 60;
  const planLimite = planTipo === 'empresa' ? 15 : 5;
  const conductores = org?.organizacion_conductores?.length ?? 0;

  const PLANES = [
    { tipo:'equipo',   nombre:'Equipo',   precio:60,  limite:5,  desc:'Ideal para equipos pequeños' },
    { tipo:'empresa',  nombre:'Empresa',  precio:120, limite:15, desc:'Para organizaciones en crecimiento' },
    { tipo:'enterprise',nombre:'Enterprise',precio:0, limite:999,desc:'Solución a medida para grandes flotas' },
  ];

  return (
    <div style={{ padding:'32px' }}>
      <div style={{ marginBottom:'32px' }}>
        <h1 style={{ fontSize:'24px', fontWeight:800, color:'#111827', marginBottom:'4px' }}>Tu suscripción</h1>
        <p style={{ fontSize:'14px', color:'#6B7280' }}>Gestiona tu plan y facturación</p>
      </div>

      {/* Plan actual */}
      <div style={{ background:'#111827', borderRadius:'16px', padding:'28px', marginBottom:'24px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <div>
          <p style={{ fontSize:'13px', color:'rgba(255,255,255,0.4)', fontWeight:600, textTransform:'uppercase', letterSpacing:'1px', marginBottom:'6px' }}>Plan actual</p>
          <h2 style={{ fontSize:'32px', fontWeight:800, color:'#fff', marginBottom:'4px' }}>
            {planTipo.charAt(0).toUpperCase() + planTipo.slice(1)}
          </h2>
          <p style={{ fontSize:'14px', color:'rgba(255,255,255,0.5)' }}>
            {conductores} / {planLimite} conductores utilizados
          </p>
        </div>
        <div style={{ textAlign:'right' }}>
          <p style={{ fontSize:'42px', fontWeight:800, color:'#fff', lineHeight:1 }}>${planPrecio}</p>
          <p style={{ fontSize:'14px', color:'rgba(255,255,255,0.4)' }}>/mes</p>
        </div>
      </div>

      {/* Barra de uso */}
      <div style={{ background:'#fff', border:'1px solid #E5E7EB', borderRadius:'14px', padding:'24px', marginBottom:'24px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', marginBottom:'12px' }}>
          <p style={{ fontSize:'14px', fontWeight:600, color:'#111827' }}>Uso de conductores</p>
          <p style={{ fontSize:'14px', color:'#6B7280' }}>{conductores} de {planLimite}</p>
        </div>
        <div style={{ background:'#F3F4F6', borderRadius:'100px', height:'8px', overflow:'hidden' }}>
          <div style={{
            width:`${Math.min((conductores/planLimite)*100, 100)}%`,
            height:'100%',
            background: conductores >= planLimite ? '#DC2626' : conductores >= planLimite*0.8 ? '#D97706' : '#059669',
            borderRadius:'100px',
            transition:'width 0.3s',
          }} />
        </div>
        {conductores >= planLimite && (
          <p style={{ fontSize:'13px', color:'#DC2626', fontWeight:600, marginTop:'8px' }}>⚠️ Has alcanzado el límite de tu plan</p>
        )}
      </div>

      {/* Opciones de plan */}
      <h3 style={{ fontSize:'18px', fontWeight:700, color:'#111827', marginBottom:'16px' }}>Planes disponibles</h3>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:'16px', marginBottom:'24px' }}>
        {PLANES.map(p => (
          <div key={p.tipo} style={{
            border: p.tipo === planTipo ? '2px solid #111827' : '1px solid #E5E7EB',
            borderRadius:'14px', padding:'24px', background:'#fff', position:'relative',
          }}>
            {p.tipo === planTipo && (
              <div style={{ position:'absolute', top:'-12px', left:'50%', transform:'translateX(-50%)', background:'#111827', color:'#fff', fontSize:'11px', fontWeight:700, padding:'4px 12px', borderRadius:'100px', whiteSpace:'nowrap' }}>
                Plan actual
              </div>
            )}
            <p style={{ fontSize:'13px', fontWeight:700, color:'#6B7280', textTransform:'uppercase', letterSpacing:'1px', marginBottom:'8px' }}>{p.nombre}</p>
            <p style={{ fontSize:'36px', fontWeight:800, color:'#111827', lineHeight:1, marginBottom:'4px' }}>
              {p.precio > 0 ? `$${p.precio}` : 'Custom'}
            </p>
            <p style={{ fontSize:'13px', color:'#6B7280', marginBottom:'12px' }}>/mes · hasta {p.limite < 999 ? p.limite : '∞'} conductores</p>
            <p style={{ fontSize:'13px', color:'#374151', marginBottom:'20px' }}>{p.desc}</p>
            {p.tipo !== planTipo ? (
              <a href="/dashboard/soporte" style={{ display:'block', textAlign:'center', background:'#111827', color:'#fff', borderRadius:'10px', padding:'10px', fontSize:'14px', fontWeight:600, textDecoration:'none' }}>
                {p.precio > planPrecio ? 'Hacer upgrade' : 'Contactar'}
              </a>
            ) : (
              <div style={{ textAlign:'center', padding:'10px', fontSize:'14px', color:'#9CA3AF' }}>Plan actual</div>
            )}
          </div>
        ))}
      </div>

      {/* Contacto facturación */}
      <div style={{ background:'#EFF6FF', border:'1px solid #BFDBFE', borderRadius:'12px', padding:'20px', display:'flex', gap:'16px', alignItems:'center' }}>
        <span style={{ fontSize:'24px' }}>💳</span>
        <div style={{ flex:1 }}>
          <p style={{ fontSize:'15px', fontWeight:700, color:'#1E40AF', marginBottom:'4px' }}>¿Necesitas cambiar tu plan o solicitar factura?</p>
          <p style={{ fontSize:'13px', color:'#3B82F6' }}>Contacta a nuestro equipo de ventas para gestionar tu suscripción, obtener facturas o hacer cambios en tu plan.</p>
        </div>
        <a href="mailto:ventas@poolsar.dev" style={{ background:'#2563EB', color:'#fff', borderRadius:'10px', padding:'10px 20px', fontSize:'14px', fontWeight:600, textDecoration:'none', whiteSpace:'nowrap' }}>
          Contactar ventas
        </a>
      </div>
    </div>
  );
}

export default function SuscripcionPage() {
  return (
    <QueryClientProvider client={queryClient}>
      <SuscripcionContent />
    </QueryClientProvider>
  );
}
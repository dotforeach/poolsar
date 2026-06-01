'use client';
// =============================================================================
// poolsar web-empresa — SidebarEmpresa
// =============================================================================
import Link            from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { useRouter }   from 'next/navigation';

const supabase = createClient(
  process.env['NEXT_PUBLIC_SUPABASE_URL']!,
  process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
);

const NAV = [
  { href: '/dashboard',             label: 'Resumen',      emoji: '📊' },
  { href: '/dashboard/conductores', label: 'Conductores',  emoji: '🚗' },
  { href: '/dashboard/rides',       label: 'Rides',        emoji: '🗺️' },
  { href: '/dashboard/telemetria',  label: 'Telemetría',   emoji: '🛡️' },
  { href: '/dashboard/suscripcion', label: 'Suscripción',  emoji: '💳' },
  { href: '/dashboard/soporte',     label: 'Soporte',      emoji: '💬' },
];

export function SidebarEmpresa({ orgNombre, orgId }: { orgNombre: string; orgId: string }) {
  const pathname = usePathname();
  const router   = useRouter();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    document.cookie = 'sb-access-token=; path=/; max-age=0';
    router.push('/login');
  };

  return (
    <aside style={{ width:'220px', minHeight:'100vh', background:'#111827', display:'flex', flexDirection:'column', flexShrink:0 }}>
      {/* Logo */}
      <div style={{ padding:'20px', borderBottom:'1px solid rgba(255,255,255,0.08)' }}>
        <p style={{ fontSize:'18px', fontWeight:800, color:'#fff', letterSpacing:'-0.5px' }}>
          pool<span style={{color:'#DC2626'}}>sar</span>
        </p>
        <p style={{ fontSize:'12px', color:'rgba(255,255,255,0.4)', marginTop:'4px', fontWeight:500 }}>
          {orgNombre}
        </p>
      </div>

      {/* Nav */}
      <nav style={{ flex:1, padding:'12px 8px' }}>
        {NAV.map(item => {
          const activo = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display:'flex', alignItems:'center', gap:'10px',
                padding:'10px 12px', borderRadius:'10px', marginBottom:'2px',
                textDecoration:'none', fontSize:'14px', fontWeight:500,
                background: activo ? 'rgba(255,255,255,0.1)' : 'transparent',
                color: activo ? '#fff' : 'rgba(255,255,255,0.5)',
                transition:'all 0.15s',
              }}
            >
              <span style={{fontSize:'16px'}}>{item.emoji}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding:'12px 8px', borderTop:'1px solid rgba(255,255,255,0.08)' }}>
        <button
          onClick={handleLogout}
          style={{ display:'flex', alignItems:'center', gap:'10px', width:'100%', padding:'10px 12px', borderRadius:'10px', background:'transparent', border:'none', cursor:'pointer', fontSize:'14px', color:'rgba(255,255,255,0.4)', fontWeight:500 }}
        >
          <span>🚪</span> Cerrar sesión
        </button>
        <p style={{ fontSize:'11px', color:'rgba(255,255,255,0.2)', textAlign:'center', marginTop:'8px' }}>poolsar v0.2.2</p>
      </div>
    </aside>
  );
}
'use client';
import { useEmpresa } from '@/lib/empresaContext';
// =============================================================================
// poolsar web-empresa — SidebarEmpresa v0.3.0
// Navegación B2B: panel RRHH, empleados, rutas, facturas
// =============================================================================
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';

const supabase = createClient(
  process.env['NEXT_PUBLIC_SUPABASE_URL']!,
  process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
);

const NAV = [
  { href: '/dashboard', label: 'Resumen', icon: '▦' },
  { href: '/dashboard/empleados', label: 'Empleados', icon: '◈' },
  { href: '/dashboard/rutas', label: 'Rutas', icon: '◎' },
  { href: '/dashboard/facturas', label: 'Facturas', icon: '◻' },
  { href: '/dashboard/soporte', label: 'Soporte', icon: '◇' },
];

export function SidebarEmpresa({ orgNombre, orgId }: { orgNombre: string; orgId: string }) {
  const { nombre } = useEmpresa();
  const displayNombre = nombre || orgNombre;
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    document.cookie = 'sb-access-token=; path=/; max-age=0';
    router.push('/login');
  };

  return (
    <aside style={{
      width: '200px',
      minHeight: '100vh',
      background: '#0A0A0A',
      display: 'flex',
      flexDirection: 'column',
      flexShrink: 0,
      borderRight: '1px solid rgba(255,255,255,0.06)',
    }}>
      {/* Logo */}
      <div style={{ padding: '24px 20px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <p style={{ fontSize: '17px', fontWeight: 700, color: '#fff', letterSpacing: '-0.5px', margin: 0 }}>
          pool<span style={{ color: '#EF4444' }}>sar</span>
          <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.25)', fontWeight: 400, marginLeft: '6px' }}>empresas</span>
        </p>
        <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.35)', marginTop: '6px', margin: '6px 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {displayNombre}
        </p>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '12px 10px' }}>
        {NAV.map(item => {
          const activo = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '9px 12px',
                borderRadius: '8px',
                marginBottom: '2px',
                textDecoration: 'none',
                fontSize: '13px',
                fontWeight: activo ? 600 : 400,
                background: activo ? 'rgba(255,255,255,0.08)' : 'transparent',
                color: activo ? '#fff' : 'rgba(255,255,255,0.4)',
                transition: 'all 0.12s',
                letterSpacing: '0.01em',
              }}
            >
              <span style={{ fontSize: '14px', opacity: activo ? 1 : 0.6 }}>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding: '10px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <button
          onClick={handleLogout}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            width: '100%',
            padding: '9px 12px',
            borderRadius: '8px',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            fontSize: '13px',
            color: 'rgba(255,255,255,0.3)',
            fontWeight: 400,
            textAlign: 'left',
          }}
        >
          <span style={{ fontSize: '14px' }}>↖</span> Cerrar sesión
        </button>
        <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.12)', textAlign: 'center', marginTop: '8px' }}>
          poolsar v0.3.0
        </p>
      </div>
    </aside>
  );
}
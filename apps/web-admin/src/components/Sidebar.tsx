// =============================================================================
// poolsar v0.1.0 — web-admin: Sidebar de navegación
// apps/web-admin/src/components/Sidebar.tsx
// =============================================================================
'use client';

import Link            from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { useRouter }   from 'next/navigation';

const supabase = createClient(
  process.env['NEXT_PUBLIC_SUPABASE_URL']!,
  process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
);

const navItems = [
  { href: '/dashboard',                label: 'Métricas',       emoji: '📊', roles: ['administrador'] },
  { href: '/dashboard/moderacion',     label: 'Moderación',     emoji: '📋', roles: ['moderador', 'administrador'] },
  { href: '/dashboard/usuarios',       label: 'Usuarios',       emoji: '👥', roles: ['moderador', 'administrador'] },
  { href: '/dashboard/organizaciones', label: 'Organizaciones', emoji: '🏢', roles: ['administrador'] },
  { href: '/dashboard/telemetria',     label: 'Telemetría',     emoji: '🛡️', roles: ['moderador', 'administrador'] },
];

export function Sidebar({ userRole }: { userRole: string }) {
  const pathname = usePathname();
  const router   = useRouter();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const itemsVisibles = navItems.filter((item) => item.roles.includes(userRole));

  return (
    <aside className="w-56 min-h-screen bg-gray-900 flex flex-col">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-gray-700">
        <p className="text-white font-bold text-lg">poolsar</p>
        <p className="text-gray-400 text-xs mt-0.5 capitalize">{userRole.replace('_', ' ')}</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {itemsVisibles.map((item) => {
          const activo = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link key={item.href} href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activo
                  ? 'bg-white text-gray-900'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
              }`}>
              <span>{item.emoji}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-gray-700">
        <button onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">
          <span>🚪</span>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </aside>
  );
}

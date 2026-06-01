'use client';
// =============================================================================
// poolsar v0.2.2 — web-admin: Sidebar con dark mode
// =============================================================================
import Link            from 'next/link';
import { usePathname } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { useRouter }   from 'next/navigation';
import { ThemeToggle } from '../components/ThemeToggle';

const supabase = createClient(
  process.env['NEXT_PUBLIC_SUPABASE_URL']!,
  process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
);

interface NavItem {
  href:     string;
  label:    string;
  emoji:    string;
  roles:    string[];
  seccion?: string;
}

const navItems: NavItem[] = [
  { href: '/dashboard',                label: 'Métricas',       emoji: '📊', roles: ['administrador'],              seccion: 'Operaciones' },
  { href: '/dashboard/moderacion',     label: 'Moderación',     emoji: '📋', roles: ['moderador', 'administrador'] },
  { href: '/dashboard/usuarios',       label: 'Usuarios',       emoji: '👥', roles: ['moderador', 'administrador'] },
  { href: '/dashboard/telemetria',     label: 'Telemetría',     emoji: '🛡️', roles: ['moderador', 'administrador'] },
  { href: '/dashboard/suscripciones',  label: 'Suscripciones',  emoji: '💳', roles: ['administrador'],              seccion: 'Finanzas'    },
  { href: '/dashboard/pagos',          label: 'Pagos',          emoji: '💰', roles: ['administrador']               },
  { href: '/dashboard/organizaciones', label: 'Organizaciones', emoji: '🏢', roles: ['administrador'],              seccion: 'Empresas'    },
  { href: '/dashboard/documentos', label: 'Documentos', emoji: '📄', roles: ['moderador', 'administrador'], seccion: 'Verificación' },
];

export function Sidebar({ userRole }: { userRole: string }) {
  const pathname = usePathname();
  const router   = useRouter();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  const itemsVisibles = navItems.filter((item) => item.roles.includes(userRole));
  let seccionActual   = '';

  return (
    <aside className="
      w-56 h-screen flex flex-col sticky top-0
      bg-gray-900 dark:bg-gray-950
    ">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-gray-700 dark:border-gray-800">
        <p className="text-white font-bold text-lg">poolsar</p>
        <p className="text-gray-400 dark:text-gray-500 text-xs mt-0.5 capitalize">
          {userRole.replace('_', ' ')}
        </p>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {itemsVisibles.map((item) => {
          const activo          = pathname === item.href || pathname.startsWith(item.href + '/');
          const mostrarSeccion  = item.seccion && item.seccion !== seccionActual;
          if (mostrarSeccion) seccionActual = item.seccion!;

          return (
            <div key={item.href}>
              {mostrarSeccion && (
                <p className="text-xs font-semibold text-gray-500 dark:text-gray-600 uppercase tracking-wider px-3 pt-4 pb-1.5">
                  {item.seccion}
                </p>
              )}
              <Link
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  activo
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white'
                    : 'text-gray-400 dark:text-gray-500 hover:text-white hover:bg-gray-800 dark:hover:bg-gray-800'
                }`}
              >
                <span>{item.emoji}</span>
                <span>{item.label}</span>
              </Link>
            </div>
          );
        })}
      </nav>

      {/* Theme toggle */}
      <div className="px-3 pb-2">
        <ThemeToggle />
      </div>

      {/* Logout */}
      <div className="px-3 py-4 border-t border-gray-700 dark:border-gray-800">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-400 dark:text-gray-500 hover:text-white hover:bg-gray-800 dark:hover:bg-gray-800 transition-colors"
        >
          <span>🚪</span>
          <span>Cerrar sesión</span>
        </button>
      </div>
    </aside>
  );
}
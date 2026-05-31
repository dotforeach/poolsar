// =============================================================================
// poolsar v0.1.0 — web-policia: Sidebar de navegación
// apps/web-policia/src/components/SidebarPolicia.tsx
// Diseño oscuro, orientado a uso en pantallas de operación 24/7.
// =============================================================================
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { ThemeToggle } from '../components/ThemeToggle';


const supabaseClient = createClient(
  process.env['NEXT_PUBLIC_SUPABASE_URL']!,
  process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
);

const navItems = [
  { href: '/dashboard', label: 'Centro de Comando', emoji: '🗺️' },
  { href: '/dashboard/historial', label: 'Historial', emoji: '📋' },
];

export function SidebarPolicia({ sosActivos = 0 }: { sosActivos?: number }) {
  const pathname = usePathname();
  const router = useRouter();
  const [hora, setHora] = useState('');

  // Reloj en tiempo real — útil durante turno nocturno
  useEffect(() => {
    const tick = () => setHora(new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = async () => {
    await supabaseClient.auth.signOut();
    router.push('/login');
  };

  return (
    <aside className="w-56 min-h-screen bg-gray-950 flex flex-col border-r border-gray-800">
      {/* Header con estado en vivo */}
      <div className="px-4 py-4 border-b border-gray-800">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-white font-bold text-sm">poolsar Policía</span>
        </div>
        <p className="text-gray-500 text-xs font-mono">{hora}</p>
        {sosActivos > 0 && (
          <div className="mt-2 bg-red-600 rounded-lg px-3 py-1.5 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            <span className="text-white text-xs font-bold">
              {sosActivos} SOS activo{sosActivos > 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>

      {/* Navegación */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const activo = pathname === item.href || pathname.startsWith(item.href + '/');
          return (
            <Link key={item.href} href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${activo
                  ? 'bg-red-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
                }`}>
              <span>{item.emoji}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-3 pb-2">
        <ThemeToggle />
      </div>

      {/* Footer */}
      <div className="px-3 py-4 border-t border-gray-800 space-y-1">
        <button onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">
          <span>🚪</span>
          <span>Cerrar sesión</span>
        </button>
        <p className="text-gray-700 text-xs text-center pt-2">poolsar v0.1.0</p>
      </div>
    </aside>
  );
}

// =============================================================================
// poolsar v0.1.0 — web-policia: Página de login
// apps/web-policia/src/app/login/page.tsx
// Diseño minimalista orientado a uso en turno policial
// =============================================================================
'use client';

import { useState }         from 'react';
import { useRouter }        from 'next/navigation';
import { createClient }     from '@supabase/supabase-js';

const supabase = createClient(
  process.env['NEXT_PUBLIC_SUPABASE_URL']!,
  process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
);

export default function LoginPolicia() {
  const router              = useRouter();
  const [email, setEmail]   = useState('');
  const [pass,  setPass]    = useState('');
  const [error, setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email, password: pass,
    });

    if (authError || !data.user) {
      setError('Credenciales incorrectas. Contacta al administrador.');
      setLoading(false);
      return;
    }

    const role = data.user.app_metadata?.['user_role'];
    if (!['agente_policia', 'administrador'].includes(role)) {
      await supabase.auth.signOut();
      setError('No tienes acceso a este sistema.');
      setLoading(false);
      return;
    }

    const session = data.session!;
    document.cookie = `sb-access-token=${session.access_token}; path=/; max-age=3600; SameSite=Lax`;
    window.location.href = '/dashboard';
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-red-600 rounded-2xl mb-4">
            <span className="text-3xl">🚨</span>
          </div>
          <h1 className="text-white text-2xl font-bold">poolsar</h1>
          <p className="text-gray-400 text-sm mt-1">Centro de Comando — Policía</p>
        </div>

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wide">
              Email institucional
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
              placeholder="agente@policia.gob"
              required
              autoComplete="email"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wide">
              Contraseña
            </label>
            <input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500"
              placeholder="••••••••"
              required
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div className="bg-red-900/40 border border-red-700 rounded-xl px-4 py-3">
              <p className="text-red-300 text-sm">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold py-3.5 rounded-xl transition-colors"
          >
            {loading ? 'Accediendo...' : 'Acceder al sistema'}
          </button>
        </form>

        <p className="text-center text-gray-600 text-xs mt-8">
          Acceso restringido al personal autorizado.<br />
          poolsar v0.1.0
        </p>
      </div>
    </div>
  );
}

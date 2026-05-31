// =============================================================================
// poolsar v0.2.2 — web-admin: Login con dark mode
// =============================================================================
'use client';
import { useState }     from 'react';
import { useRouter }    from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env['NEXT_PUBLIC_SUPABASE_URL']!,
  process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
);

export default function LoginAdmin() {
  const router                = useRouter();
  const [email,   setEmail]   = useState('');
  const [pass,    setPass]    = useState('');
  const [error,   setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password: pass });
    if (authError || !data.user) {
      setError('Credenciales incorrectas.');
      setLoading(false);
      return;
    }
    const role = data.user.app_metadata?.['user_role'];
    if (!['moderador', 'administrador'].includes(role)) {
      await supabase.auth.signOut();
      setError('No tienes acceso al panel de administración.');
      setLoading(false);
      return;
    }
    const session = data.session!;
    document.cookie = `sb-access-token=${session.access_token}; path=/; max-age=3600; SameSite=Lax`;
    window.location.href = '/dashboard';
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-8 shadow-sm">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">poolsar</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">Panel de Administración</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Email</label>
            <input
              type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
              className="w-full border border-gray-300 dark:border-gray-600 rounded-xl px-4 py-3 text-gray-900 dark:text-white bg-white dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-gray-400 focus:border-transparent placeholder-gray-400 dark:placeholder-gray-500"
              placeholder="tu@email.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Contraseña</label>
            <input
              type="password" value={pass} onChange={(e) => setPass(e.target.value)} required
              className="w-full border border-gray-300 dark:border-gray-600 rounded-xl px-4 py-3 text-gray-900 dark:text-white bg-white dark:bg-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-gray-400 focus:border-transparent placeholder-gray-400 dark:placeholder-gray-500"
              placeholder="••••••••"
            />
          </div>
          {error && (
            <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl px-4 py-3">
              <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
            </div>
          )}
          <button
            type="submit" disabled={loading}
            className="w-full bg-gray-900 dark:bg-gray-700 hover:bg-gray-700 dark:hover:bg-gray-600 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors text-sm"
          >
            {loading ? 'Accediendo...' : 'Iniciar sesión'}
          </button>
        </form>
        <p className="text-center text-gray-400 dark:text-gray-500 text-xs mt-6">poolsar v0.2.2 · Acceso restringido</p>
      </div>
    </div>
  );
}
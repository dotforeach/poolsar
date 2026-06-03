'use client';
// =============================================================================
// poolsar web-empresa — Login
// Solo para usuarios con rol admin_organizacion
// =============================================================================
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env['NEXT_PUBLIC_SUPABASE_URL']!,
  process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']!,
);

export default function LoginEmpresa() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email, password: pass,
    });

    if (authError || !data.user) {
      setError('Credenciales incorrectas.');
      setLoading(false);
      return;
    }

    const role = data.user.app_metadata?.['user_role'];
    console.log('Role:', role, 'App metadata:', data.user.app_metadata);
    if (role !== 'empresa' && role !== 'admin_organizacion') {
      await supabase.auth.signOut();
      setError('No tienes acceso al portal de empresas. Contacta a poolsar.');
      setLoading(false);
      return;
    }

    const session = data.session!;
    document.cookie = `sb-access-token=${session.access_token}; path=/; max-age=3600; SameSite=Lax`;
    window.location.href = '/dashboard';
    //router.push('/dashboard');
  };

  return (
    <div style={{ minHeight: '100vh', background: '#111827', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div style={{ width: '100%', maxWidth: '400px' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <p style={{ fontSize: '28px', fontWeight: 800, color: '#fff', letterSpacing: '-0.5px' }}>
            pool<span style={{ color: '#DC2626' }}>sar</span>
          </p>
          <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.4)', marginTop: '4px' }}>Portal de Empresas</p>
        </div>

        {/* Card */}
        <div style={{ background: '#1F2937', borderRadius: '16px', padding: '32px', border: '1px solid rgba(255,255,255,0.1)' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: '#fff', marginBottom: '6px' }}>Iniciar sesión</h1>
          <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.4)', marginBottom: '24px' }}>
            Accede con las credenciales que poolsar te proporcionó
          </p>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'rgba(255,255,255,0.6)', marginBottom: '6px' }}>Email</label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)} required
                placeholder="empresa@poolsar.dev"
                style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', padding: '12px 14px', fontSize: '15px', color: '#fff', outline: 'none' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'rgba(255,255,255,0.6)', marginBottom: '6px' }}>Contraseña</label>
              <input
                type="password" value={pass} onChange={e => setPass(e.target.value)} required
                placeholder="••••••••"
                style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', padding: '12px 14px', fontSize: '15px', color: '#fff', outline: 'none' }}
              />
            </div>

            {error && (
              <div style={{ background: 'rgba(220,38,38,0.15)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: '10px', padding: '12px', fontSize: '14px', color: '#FCA5A5' }}>
                {error}
              </div>
            )}

            <button
              type="submit" disabled={loading}
              style={{ background: '#DC2626', color: '#fff', border: 'none', borderRadius: '10px', padding: '14px', fontSize: '15px', fontWeight: 700, cursor: 'pointer', opacity: loading ? 0.6 : 1 }}
            >
              {loading ? 'Accediendo...' : 'Iniciar sesión'}
            </button>
          </form>
        </div>

        <p style={{ textAlign: 'center', fontSize: '13px', color: 'rgba(255,255,255,0.2)', marginTop: '24px' }}>
          poolsar v0.2.2 · Portal exclusivo para organizaciones
        </p>
      </div>
    </div>
  );
}
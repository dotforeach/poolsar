// =============================================================================
// poolsar web-empresa — Dashboard Layout
// Verifica que el usuario es admin_organizacion
// =============================================================================
import { redirect } from 'next/navigation';
import { cookies }  from 'next/headers';
import { EmpresaProvider } from '@/lib/empresaContext';
import { SidebarEmpresa } from '@/components/SidebarEmpresa';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const authCookie  = cookieStore.getAll().find(c => c.name === 'poolsar-access-token');
  if (!authCookie) redirect('/login');

  let userRole      = '';
  let orgId         = '';
  let orgNombre     = '';
  try {
    const parts   = authCookie!.value.split('.');
    const payload = JSON.parse(atob(parts[1]!));
    userRole      = payload?.app_metadata?.user_role ?? '';
    orgId         = payload?.app_metadata?.organizacion_id ?? '';
    orgNombre     = payload?.user_metadata?.organizacion_nombre ?? payload?.user_metadata?.full_name ?? 'Mi organización';
  } catch {
    redirect('/login');
  }

  if (userRole !== 'empresa' && userRole !== 'admin_organizacion') redirect('/login');

  return (
    <EmpresaProvider inicial={orgNombre}>
    <div style={{ display:'flex', height:'100vh', overflow:'hidden' }}>
      <SidebarEmpresa orgNombre={orgNombre} orgId={orgId} />
      <main style={{ flex:1, overflow:'auto', background:'#F9FAFB' }}>
        {children}
      </main>
    </div>
    </EmpresaProvider>
  );
}
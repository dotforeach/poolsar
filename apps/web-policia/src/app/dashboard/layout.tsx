import { redirect }       from 'next/navigation';
import { cookies }        from 'next/headers';
import { SidebarPolicia } from '../../components/SidebarPolicia';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const authCookie  = cookieStore.getAll().find(c => c.name === 'poolsar-access-token');
  if (!authCookie) redirect('/login');

  let userRole = '';
  try {
    const parts   = authCookie!.value.split('.');
    const payload = JSON.parse(atob(parts[1]!));
    userRole = payload?.app_metadata?.user_role ?? '';
  } catch {
    redirect('/login');
  }

  if (!['agente_policia', 'administrador'].includes(userRole)) {
    redirect('/acceso-denegado');
  }

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <SidebarPolicia />
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {children}
      </div>
    </div>
  );
}

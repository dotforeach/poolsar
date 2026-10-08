// =============================================================================
// poolsar v0.1.0 — web-admin: Layout del dashboard
// apps/web-admin/src/app/dashboard/layout.tsx
// =============================================================================
import { redirect } from 'next/navigation';
import { cookies }  from 'next/headers';
import { Sidebar }  from '../../components/Sidebar';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const authCookie  = cookieStore.getAll().find(c => c.name === 'poolsar-access-token');

  if (!authCookie) redirect('/login');

  let userRole = '';
  try {
    const parts  = authCookie!.value.split('.');
    const payload = JSON.parse(atob(parts[1]!));
    userRole = payload?.app_metadata?.user_role ?? '';
  } catch {
    redirect('/login');
  }

  if (!['moderador', 'administrador'].includes(userRole)) {
    redirect('/acceso-denegado');
  }

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
      <Sidebar userRole={userRole} />
      <main className="flex-1 overflow-auto bg-gray-50 dark:bg-gray-900">
        {children}
      </main>
    </div>
  );
}

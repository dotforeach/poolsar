// =============================================================================
// poolsar v0.1.0 — web-admin: Layout raíz
// apps/web-admin/src/app/layout.tsx
// =============================================================================
import type { Metadata } from 'next';
import { Providers }    from './providers';
import './globals.css';

export const metadata: Metadata = {
  title:       'poolsar — Panel de Administración',
  description: 'Panel interno de gestión para moderadores y administradores',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, padding: 0, fontFamily: 'system-ui, sans-serif' }}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

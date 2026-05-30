// =============================================================================
// poolsar v0.1.0 — Next.js Web: Layout raíz + Middleware de auth
// Dashboard accesible para: moderador, agente_policia, administrador.
// =============================================================================

// ---------------------------------------------------------------------------
// app/layout.tsx — Layout raíz
// ---------------------------------------------------------------------------
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title:       'poolsar — Panel de Gestión',
  description: 'Dashboard interno de poolsar',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

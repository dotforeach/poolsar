// =============================================================================
// poolsar v0.1.0 — web-policia: Layout raíz
// apps/web-policia/src/app/layout.tsx
// =============================================================================
import type { Metadata } from 'next';
import { Providers }    from './providers';
import './globals.css';

export const metadata: Metadata = {
  title:       'poolsar — Centro de Comando Policial',
  description: 'Dashboard de alertas SOS en tiempo real para agentes de policía',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, padding: 0, fontFamily: 'system-ui, sans-serif', background: '#0f172a' }}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

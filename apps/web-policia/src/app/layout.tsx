// =============================================================================
// poolsar v0.2.2 — web-policia: Layout raíz con dark mode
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
    <html lang="es" suppressHydrationWarning>
      <body style={{ margin: 0, padding: 0, fontFamily: 'system-ui, sans-serif' }}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
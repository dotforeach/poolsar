// =============================================================================
// poolsar — web-empresa: Layout raíz
// Portal B2B para administradores de organizaciones
// =============================================================================
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title:       'poolsar Empresas — Portal de administración',
  description: 'Gestiona los conductores y rides de tu organización en poolsar.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
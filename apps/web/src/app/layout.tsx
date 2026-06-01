import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title:       'poolsar — Carpooling seguro en Panamá',
  description: 'Conectamos conductores y pasajeros verificados para compartir rutas diarias en Panamá.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  );
}

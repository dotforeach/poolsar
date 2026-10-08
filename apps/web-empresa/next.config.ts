import path from 'node:path';
import type { NextConfig } from 'next';

// Los rewrites se resuelven en `next build`: API_INTERNAL_URL debe existir al construir.
const API_URL = process.env['API_INTERNAL_URL'] ?? process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4001';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Imagen Docker mínima: copia solo lo necesario (server.js + dependencias trazadas).
  // La raíz de trazado es la del monorepo para incluir paquetes de workspace.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../../'),
  allowedDevOrigins: ['192.168.0.12'],
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${API_URL}/api/v1/:path*` },
    ];
  },
};

export default nextConfig;

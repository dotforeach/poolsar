// apps/web-admin/next.config.ts
// =============================================================================
// poolsar v0.2.2
// El navegador llama a /api/v1/* en este mismo origen y Next lo reenvía a la API.
// OJO: los rewrites se resuelven en `next build`, así que API_INTERNAL_URL debe
// estar disponible al construir la imagen (build arg), no solo al ejecutarla.
//
//   API_INTERNAL_URL=http://localhost:4001    (dev) | http://api:4001 (Docker)
// =============================================================================
import path from 'node:path';
import type { NextConfig } from 'next';

const API_URL = process.env['API_INTERNAL_URL'] ?? process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4001';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Imagen Docker mínima: copia solo lo necesario (server.js + dependencias trazadas).
  // La raíz de trazado es la del monorepo para incluir paquetes de workspace.
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../../'),

  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${API_URL}/api/v1/:path*`,
      },
      {
        source: '/storage/:path*',
        destination: 'http://localhost:9000/:path*',
      },
    ];
  },

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
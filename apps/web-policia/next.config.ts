// apps/web-policia/next.config.ts
// =============================================================================
// poolsar v0.2.2
// El navegador llama a /api/v1/* en este origen y Next lo reenvía a la API.
// Los rewrites se resuelven en `next build`: API_INTERNAL_URL debe existir al construir.
//   API_INTERNAL_URL=http://localhost:4001    (dev) | http://api:4001 (Docker)
//   NEXT_PUBLIC_REALTIME_URL=<origen público de la API> para el WebSocket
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
        source:      '/api/v1/:path*',
        destination: `${API_URL}/api/v1/:path*`,
      },
    ];
  },

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options',        value: 'DENY'    },
          { key: 'X-Content-Type-Options',  value: 'nosniff' },
          { key: 'Referrer-Policy',         value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
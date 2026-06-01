// apps/web-admin/next.config.ts
// =============================================================================
// poolsar v0.2.2
// Los rewrites usan variables de entorno para funcionar tanto en local
// como dentro de Docker (donde localhost no apunta al host).
//
// Variables necesarias en .env.local:
//   NEXT_PUBLIC_API_URL=http://localhost:4001        (dev local)
//   NEXT_PUBLIC_SUPABASE_URL=http://localhost:9999   (dev local)
//
// Variables necesarias en docker-compose (para el contenedor web-admin):
//   NEXT_PUBLIC_API_URL=http://poolsar_api:4001
//   NEXT_PUBLIC_SUPABASE_URL=http://poolsar_auth:9999
// =============================================================================
import type { NextConfig } from 'next';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4001';
const GOTRUE_URL = process.env['GOTRUE_URL'] ?? 'http://localhost:9999';

const nextConfig: NextConfig = {
  reactStrictMode: true,

  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${API_URL}/api/v1/:path*`,
      },
      {
        source: '/auth/v1/:path*',
        destination: `${GOTRUE_URL}/:path*`,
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
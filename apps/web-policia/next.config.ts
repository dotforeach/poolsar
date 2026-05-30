// apps/web-policia/next.config.ts
// =============================================================================
// poolsar v0.2.2
// Variables necesarias en .env.local:
//   NEXT_PUBLIC_API_URL=http://localhost:4001
//   NEXT_PUBLIC_SUPABASE_URL=http://localhost:3020  (para el rewrite de auth)
// =============================================================================
import type { NextConfig } from 'next';

const API_URL      = process.env['NEXT_PUBLIC_API_URL']      ?? 'http://localhost:4001';
const SUPABASE_URL = process.env['NEXT_PUBLIC_SUPABASE_URL'] ?? 'http://localhost:9999';

const nextConfig: NextConfig = {
  reactStrictMode: true,

  async rewrites() {
    return [
      {
        source:      '/api/v1/:path*',
        destination: `${API_URL}/api/v1/:path*`,
      },
      {
        source:      '/auth/v1/:path*',
        destination: `${SUPABASE_URL}/:path*`,
      },
      {
        source:      '/rest/v1/:path*',
        destination: `http://localhost:3001/:path*`,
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
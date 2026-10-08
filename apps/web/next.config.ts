// apps/web/next.config.ts
// El navegador llama a /api/v1/* en este origen y Next lo reenvía a la API.
// Los rewrites se resuelven en `next build`: API_INTERNAL_URL debe existir al construir.
import path from 'node:path';
import type { NextConfig } from 'next';

const API_URL = process.env['API_INTERNAL_URL'] ?? process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4001';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../../'),

  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${API_URL}/api/v1/:path*` }];
  },
};

export default nextConfig;

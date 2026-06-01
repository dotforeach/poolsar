import type { NextConfig } from 'next';

const API_URL = process.env['NEXT_PUBLIC_API_URL'] ?? 'http://localhost:4001';
const GOTRUE_URL = process.env['GOTRUE_URL'] ?? 'http://localhost:9999';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ['192.168.0.12'],
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${API_URL}/api/v1/:path*` },
      { source: '/auth/v1/:path*', destination: `${GOTRUE_URL}/:path*` },
    ];
  },
};

export default nextConfig;

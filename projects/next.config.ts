import type { NextConfig } from 'next';

// Must be set at BUILD time for static chunk URLs. Runtime-only env is not enough.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || '').trim().replace(/\/+$/, '');

const nextConfig: NextConfig = {
  // outputFileTracingRoot: path.resolve(__dirname, '../../'),  // Uncomment and add 'import path from "path"' if needed
  /* config options here */
  allowedDevOrigins: ['*.dev.coze.site'],
  // Prefer webpack for basePath reliability under a subpath reverse-proxy (/ha2).
  // Turbopack prod builds have emitted bare /_next URLs that hit the site root SPA.
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;

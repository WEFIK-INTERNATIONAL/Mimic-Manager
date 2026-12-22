import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@mimic-manager/ui', '@mimic-manager/types'],
  // The images are already sized and compressed. Vercel answers /_next/image with 404 in a multi-service project.
  images: { unoptimized: true },
  async headers() {
    return [
      // WordPress Playground downloads the plugin from here.
      { source: '/demo/:file*', headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }] },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' }
        ]
      }
    ];
  },
  async redirects() {
    // Addresses of the unpublished dashboard prototype.
    return ['files', 'jobs', 'media', 'media/alt-text', 'replicator', 'seo', 'settings', 'sites', 'speed'].map((path) => ({
      source: `/${path}`,
      destination: '/',
      permanent: false
    }));
  }
};

export default nextConfig;

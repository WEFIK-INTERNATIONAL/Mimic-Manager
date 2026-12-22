import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@mimic-manager/ui', '@mimic-manager/types'],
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

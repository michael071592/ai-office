import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@atrium/shared', '@atrium/ui'],
  reactStrictMode: true,
  experimental: {
    // typedRoutes helps catch broken links
  },
};

export default nextConfig;

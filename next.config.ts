import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    '/api/export/rl': ['./public/replays/**/*'],
  },
};

export default nextConfig;

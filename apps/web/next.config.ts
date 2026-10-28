import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@lifeos/contracts', '@lifeos/validation', '@lifeos/design-tokens'],
};

export default nextConfig;

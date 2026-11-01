import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@lifeos/api-client',
    '@lifeos/contracts',
    '@lifeos/validation',
    '@lifeos/design-tokens',
  ],
};

export default nextConfig;

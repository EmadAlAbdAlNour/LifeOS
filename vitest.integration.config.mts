import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./apps/web/src', import.meta.url)),
      'react-native': 'react-native-web',
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/database/test/integration/**/*.test.ts', 'apps/web/test/integration/**/*.test.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    env: {
      RATE_LIMIT_HASH_SECRET: 'test-rate-limit-hash-secret-minimum-32-chars-long!',
      JWT_SECRET: 'test-jwt-secret-minimum-32-chars-long-for-vitest-suite!',
      DATABASE_URL: process.env.DATABASE_URL || 'postgresql://postgres@127.0.0.1:55432/lifeos_test',
      DIRECT_URL: process.env.DIRECT_URL || 'postgresql://postgres@127.0.0.1:55432/lifeos_test',
    },
  },
});

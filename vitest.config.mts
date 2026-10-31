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
    include: ['packages/**/*.{test,spec}.ts', 'apps/**/*.{test,spec}.ts'],
    exclude: ['apps/web/test/e2e/**', 'packages/database/test/integration/**', '**/node_modules/**', '**/dist/**'],
    env: {
      RATE_LIMIT_HASH_SECRET: 'test-rate-limit-hash-secret-minimum-32-chars-long!',
      JWT_SECRET: 'test-jwt-secret-minimum-32-chars-long-for-vitest-suite!',
    },
  },
});

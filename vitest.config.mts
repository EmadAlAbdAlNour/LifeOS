import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  define: {
    __DEV__: true,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./apps/web/src', import.meta.url)),
      'react-native': 'react-native-web',
      'expo-secure-store': fileURLToPath(new URL('./apps/mobile/test/mocks/expo-secure-store.ts', import.meta.url)),
      'expo-local-authentication': fileURLToPath(new URL('./apps/mobile/test/mocks/expo-local-authentication.ts', import.meta.url)),
      'expo-notifications': fileURLToPath(new URL('./apps/mobile/test/mocks/expo-notifications.ts', import.meta.url)),
      '@react-native-async-storage/async-storage': fileURLToPath(new URL('./apps/mobile/test/mocks/async-storage.ts', import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/**/*.{test,spec}.ts', 'apps/**/*.{test,spec}.ts'],
    exclude: ['apps/web/test/e2e/**', 'apps/web/test/integration/**', 'packages/database/test/integration/**', '**/node_modules/**', '**/dist/**'],
    env: {
      RATE_LIMIT_HASH_SECRET: 'test-rate-limit-hash-secret-minimum-32-chars-long!',
      JWT_SECRET: 'test-jwt-secret-minimum-32-chars-long-for-vitest-suite!',
    },
  },
});

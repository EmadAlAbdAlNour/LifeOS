// Life OS Mobile — API Configuration & URL Resolution Unit Tests
// Standards: NFR-SEC-002, NFR-ERR-001, FR-DATA-002

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { getBaseUrl } from '../src/services/api';

describe('Mobile API Base URL Resolution', () => {
  const originalEnv = process.env.EXPO_PUBLIC_API_URL;
  const originalDev = (globalThis as any).__DEV__;

  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.EXPO_PUBLIC_API_URL = originalEnv;
    } else {
      delete process.env.EXPO_PUBLIC_API_URL;
    }
    (globalThis as any).__DEV__ = originalDev;
  });

  it('should prioritize EXPO_PUBLIC_API_URL when set', () => {
    process.env.EXPO_PUBLIC_API_URL = 'https://custom-api.example.com';
    expect(getBaseUrl()).toBe('https://custom-api.example.com');
  });

  it('should default to live production Vercel backend when running in standalone release mode (__DEV__ is false)', () => {
    (globalThis as any).__DEV__ = false;
    expect(getBaseUrl()).toBe('https://emad-lifeos.vercel.app');
  });

  it('should default to emulator loopback when running in local development mode (__DEV__ is true)', () => {
    (globalThis as any).__DEV__ = true;
    expect(getBaseUrl()).toBe('http://10.0.2.2:3000');
  });
});


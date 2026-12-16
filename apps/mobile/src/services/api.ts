// Life OS Mobile — API Client Configuration
// Standards: NFR-SEC-002, NFR-ERR-001, FR-DATA-002

import { LifeOsApiClient, TokenProvider } from '@lifeos/api-client';
import { storage } from './storage';

export const getBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  // Production standalone release defaults to live Vercel backend
  if (typeof __DEV__ !== 'undefined' && !__DEV__) {
    return 'https://emad-lifeos.vercel.app';
  }
  // Standard Android Emulator maps host localhost to 10.0.2.2
  return 'http://10.0.2.2:3000';
};

export const mobileTokenProvider: TokenProvider = {
  getAccessToken: async () => {
    return storage.getAccessToken();
  },
  getRefreshToken: async () => {
    return storage.getRefreshToken();
  },
  onTokensRefreshed: async ({ accessToken, refreshToken }) => {
    await storage.setAccessToken(accessToken);
    if (refreshToken) {
      await storage.setRefreshToken(refreshToken);
    }
  },
  onAuthenticationFailed: async () => {
    await storage.clearAuthTokens();
  },
};

export const apiClient = new LifeOsApiClient({
  baseUrl: getBaseUrl(),
  tokenProvider: mobileTokenProvider,
  defaultHeaders: {
    'X-Client-Platform': 'mobile-android',
  },
});

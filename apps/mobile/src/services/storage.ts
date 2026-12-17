// Life OS Mobile — Secure Native Storage Adapter
// Standards: NFR-SEC-002, FR-DATA-002 (Privacy First, Zero Third-Party Telemetry)

import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const MEMORY_STORE = new Map<string, string>();

/**
 * Platform-safe local persistence interface.
 * Uses expo-secure-store for sensitive credentials (access & refresh tokens),
 * and @react-native-async-storage/async-storage for non-sensitive preferences.
 */
class LocalStorageAdapter {
  private async isSecureStoreAvailable(): Promise<boolean> {
    if (Platform.OS === 'web') return false;
    try {
      if (typeof SecureStore.isAvailableAsync === 'function') {
        return await SecureStore.isAvailableAsync();
      }
      return true;
    } catch {
      return false;
    }
  }

  // --- Secure Storage for Sensitive Tokens ---

  private async getSecure(key: string): Promise<string | null> {
    try {
      if (await this.isSecureStoreAvailable()) {
        return await SecureStore.getItemAsync(key);
      }
    } catch {
      // Graceful fallback to memory on error
    }
    return MEMORY_STORE.get(key) ?? null;
  }

  private async setSecure(key: string, value: string): Promise<void> {
    try {
      if (await this.isSecureStoreAvailable()) {
        await SecureStore.setItemAsync(key, value, {
          keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
        });
        return;
      }
    } catch {
      // Fallback
    }
    MEMORY_STORE.set(key, value);
  }

  private async deleteSecure(key: string): Promise<void> {
    try {
      if (await this.isSecureStoreAvailable()) {
        await SecureStore.deleteItemAsync(key);
      }
    } catch {
      // Fallback
    }
    MEMORY_STORE.delete(key);
  }

  // --- Generic key/value storage for cached reads and the write queue ---

  /**
   * A public door to the same persistent store the preferences use. Cached
   * reads and queued writes are not secrets, but they do have to survive a
   * restart, which is the whole point of them.
   */
  async getCachedValue(key: string): Promise<string | null> {
    return this.getPreference(key);
  }

  async setCachedValue(key: string, value: string): Promise<void> {
    await this.setPreference(key, value);
  }

  async removeCachedValue(key: string): Promise<void> {
    await this.deletePreference(key);
  }

  // --- Persistent Storage for Non-Sensitive Preferences ---

  private async getPreference(key: string): Promise<string | null> {
    try {
      const val = await AsyncStorage.getItem(key);
      if (val !== null) return val;
    } catch {
      // Fallback to memory
    }
    return MEMORY_STORE.get(key) ?? null;
  }

  private async setPreference(key: string, value: string): Promise<void> {
    try {
      await AsyncStorage.setItem(key, value);
    } catch {
      // Fallback
    }
    MEMORY_STORE.set(key, value);
  }

  private async deletePreference(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // Fallback
    }
    MEMORY_STORE.delete(key);
  }

  // --- Public Auth Token Methods ---

  async getAccessToken(): Promise<string | null> {
    return this.getSecure('lifeos_access_token');
  }

  async setAccessToken(token: string): Promise<void> {
    await this.setSecure('lifeos_access_token', token);
  }

  async getRefreshToken(): Promise<string | null> {
    return this.getSecure('lifeos_refresh_token');
  }

  async setRefreshToken(token: string): Promise<void> {
    await this.setSecure('lifeos_refresh_token', token);
  }

  async clearAuthTokens(): Promise<void> {
    await this.deleteSecure('lifeos_access_token');
    await this.deleteSecure('lifeos_refresh_token');
  }

  // --- Public Preference Methods ---

  async getLocale(): Promise<string | null> {
    return this.getPreference('lifeos_locale');
  }

  async setLocale(locale: string): Promise<void> {
    await this.setPreference('lifeos_locale', locale);
  }

  async getTheme(): Promise<string | null> {
    return this.getPreference('lifeos_theme');
  }

  async setTheme(theme: string): Promise<void> {
    await this.setPreference('lifeos_theme', theme);
  }

  async getBiometricEnabled(): Promise<boolean> {
    const val = await this.getPreference('lifeos_biometrics_enabled');
    return val === 'true';
  }

  async setBiometricEnabled(enabled: boolean): Promise<void> {
    await this.setPreference('lifeos_biometrics_enabled', enabled ? 'true' : 'false');
  }

  async getNotificationEnabled(): Promise<boolean> {
    const val = await this.getPreference('lifeos_notifications_enabled');
    return val !== 'false'; // Enabled by default
  }

  async setNotificationEnabled(enabled: boolean): Promise<void> {
    await this.setPreference('lifeos_notifications_enabled', enabled ? 'true' : 'false');
  }

  async getNotificationTime(): Promise<string> {
    return (await this.getPreference('lifeos_notification_time')) || '09:00';
  }

  async setNotificationTime(time: string): Promise<void> {
    await this.setPreference('lifeos_notification_time', time);
  }

  // --- Clear All Storage ---

  async clearAll(): Promise<void> {
    await this.clearAuthTokens();
    try {
      await AsyncStorage.clear();
    } catch {
      // Ignored
    }
    MEMORY_STORE.clear();
  }
}

export const storage = new LocalStorageAdapter();

// Life OS Mobile — Secure Local Storage Adapter
// Standards: NFR-SEC-002, FR-DATA-002 (Privacy First, Zero Third-Party Telemetry)

const MEMORY_STORE = new Map<string, string>();

/**
 * Platform-safe local persistence interface.
 * Implements fallback mechanisms for web testing, Node Vitest runner, and native mobile.
 */
class LocalStorageAdapter {
  private async getRaw(key: string): Promise<string | null> {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const val = window.localStorage.getItem(key);
        if (val !== null) return val;
      } catch {
        // Fallback to memory
      }
    }
    return MEMORY_STORE.get(key) ?? null;
  }

  private async setRaw(key: string, value: string): Promise<void> {
    MEMORY_STORE.set(key, value);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Ignored
      }
    }
  }

  private async deleteRaw(key: string): Promise<void> {
    MEMORY_STORE.delete(key);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignored
      }
    }
  }

  // Auth tokens
  async getAccessToken(): Promise<string | null> {
    return this.getRaw('lifeos_access_token');
  }

  async setAccessToken(token: string): Promise<void> {
    await this.setRaw('lifeos_access_token', token);
  }

  async getRefreshToken(): Promise<string | null> {
    return this.getRaw('lifeos_refresh_token');
  }

  async setRefreshToken(token: string): Promise<void> {
    await this.setRaw('lifeos_refresh_token', token);
  }

  async clearAuthTokens(): Promise<void> {
    await this.deleteRaw('lifeos_access_token');
    await this.deleteRaw('lifeos_refresh_token');
  }

  // Preferences
  async getLocale(): Promise<string | null> {
    return this.getRaw('lifeos_locale');
  }

  async setLocale(locale: string): Promise<void> {
    await this.setRaw('lifeos_locale', locale);
  }

  async getTheme(): Promise<string | null> {
    return this.getRaw('lifeos_theme');
  }

  async setTheme(theme: string): Promise<void> {
    await this.setRaw('lifeos_theme', theme);
  }

  async getBiometricEnabled(): Promise<boolean> {
    const val = await this.getRaw('lifeos_biometrics_enabled');
    return val === 'true';
  }

  async setBiometricEnabled(enabled: boolean): Promise<void> {
    await this.setRaw('lifeos_biometrics_enabled', enabled ? 'true' : 'false');
  }

  async getNotificationEnabled(): Promise<boolean> {
    const val = await this.getRaw('lifeos_notifications_enabled');
    return val !== 'false'; // Enabled by default
  }

  async setNotificationEnabled(enabled: boolean): Promise<void> {
    await this.setRaw('lifeos_notifications_enabled', enabled ? 'true' : 'false');
  }

  async getNotificationTime(): Promise<string> {
    return (await this.getRaw('lifeos_notification_time')) || '09:00';
  }

  async setNotificationTime(time: string): Promise<void> {
    await this.setRaw('lifeos_notification_time', time);
  }

  // Clear all application data
  async clearAll(): Promise<void> {
    MEMORY_STORE.clear();
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.clear();
      } catch {
        // Ignored
      }
    }
  }
}

export const storage = new LocalStorageAdapter();

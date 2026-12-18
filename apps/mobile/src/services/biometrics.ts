// Life OS Mobile — Real Biometric Authentication Service
// Standards: NFR-SEC-002, FR-DATA-002 (Privacy First, Zero Third-Party Telemetry)

import * as LocalAuthentication from 'expo-local-authentication';
import { storage } from './storage';

export interface BiometricStatus {
  isAvailable: boolean;
  isEnrolled: boolean;
  biometryType: 'FINGERPRINT' | 'FACIAL_RECOGNITION' | 'IRIS' | 'NONE';
  isEnabled: boolean;
}

export interface BiometricAuthResult {
  success: boolean;
  error?: string;
  cancelled?: boolean;
}

/** Screens that care about the app lock hear about it the moment it changes. */
type AppLockListener = (enabled: boolean) => void;
const appLockListeners = new Set<AppLockListener>();

export function onAppLockChanged(listener: AppLockListener): () => void {
  appLockListeners.add(listener);
  return () => {
    appLockListeners.delete(listener);
  };
}

class BiometricService {
  /**
   * Checks whether biometric hardware is available and enrolled on the device.
   * Interrogates the native Android BiometricPrompt / iOS LocalAuthentication APIs.
   */
  async checkAvailability(): Promise<BiometricStatus> {
    const isEnabled = await storage.getBiometricEnabled();

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      if (!hasHardware) {
        return {
          isAvailable: false,
          isEnrolled: false,
          biometryType: 'NONE',
          isEnabled,
        };
      }

      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

      let biometryType: BiometricStatus['biometryType'] = 'NONE';
      if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        biometryType = 'FACIAL_RECOGNITION';
      } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        biometryType = 'FINGERPRINT';
      } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
        biometryType = 'IRIS';
      }

      return {
        isAvailable: hasHardware && isEnrolled,
        isEnrolled,
        biometryType,
        isEnabled,
      };
    } catch {
      // In headless test environments or when native API is missing
      return {
        isAvailable: false,
        isEnrolled: false,
        biometryType: 'NONE',
        isEnabled,
      };
    }
  }

  /**
   * Sets user preference for biometric app lock.
   */
  async setEnabled(enabled: boolean): Promise<void> {
    await storage.setBiometricEnabled(enabled);
    for (const listener of appLockListeners) {
      try {
        listener(enabled);
      } catch {
        // A listener that throws must not stop the setting from being stored.
      }
    }
  }

  /**
   * Invokes the real native BiometricPrompt dialog.
   * Returns true only when user successfully authenticates.
   */
  async authenticatePrompt(promptMessage: string): Promise<boolean> {
    const status = await this.checkAvailability();
    if (!status.isEnabled) {
      // App lock is not enabled by user
      return true;
    }

    if (!status.isAvailable) {
      // Hardware not available or not enrolled
      return false;
    }

    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: promptMessage || 'Authenticate to unlock Life OS',
        cancelLabel: 'Cancel',
        disableDeviceFallback: false,
      });

      return result.success === true;
    } catch {
      return false;
    }
  }

  /**
   * Detailed authentication prompt returning full result with cancellation flags.
   */
  async authenticateWithResult(
    promptMessage: string,
    options: { bypassStoredFlag?: boolean } = {}
  ): Promise<BiometricAuthResult> {
    const status = await this.checkAvailability();
    // Turning the lock on is proved by one real unlock, before anything is
    // stored; everywhere else the stored setting decides whether to ask.
    if (!status.isEnabled && !options.bypassStoredFlag) {
      return { success: true };
    }

    if (!status.isAvailable) {
      return {
        success: false,
        error: !status.isEnrolled ? 'BIOMETRICS_NOT_ENROLLED' : 'HARDWARE_UNAVAILABLE',
      };
    }

    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: promptMessage || 'Authenticate to unlock Life OS',
        cancelLabel: 'Cancel',
        disableDeviceFallback: false,
      });

      if (result.success) {
        return { success: true };
      }

      return {
        success: false,
        cancelled: result.error === 'user_cancel' || result.error === 'system_cancel',
        error: result.error,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'BIOMETRIC_ERROR',
      };
    }
  }
}

export const biometricService = new BiometricService();

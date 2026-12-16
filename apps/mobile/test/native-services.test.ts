// Life OS Mobile — Genuine Native Service Unit Tests
// Standards: NFR-SEC-002, FR-DATA-002, FR-AUTH-001..007

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Platform } from 'react-native';
import { storage } from '../src/services/storage';
import { biometricService } from '../src/services/biometrics';
import { notificationService } from '../src/services/notifications';
import { mockSecureStore } from './mocks/expo-secure-store';
import { mockLocalAuth, AuthenticationType } from './mocks/expo-local-authentication';
import { mockNotifications } from './mocks/expo-notifications';

const originalPlatform = Platform.OS;

describe('Genuine Native Mobile Capabilities', () => {
  beforeEach(async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    mockSecureStore.reset();
    mockLocalAuth.reset();
    mockNotifications.reset();
    await storage.clearAll();
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalPlatform, configurable: true });
  });

  describe('Secure Storage & Preferences Isolation', () => {
    it('persists access and refresh tokens via SecureStore', async () => {
      await storage.setAccessToken('auth-token-secure');
      await storage.setRefreshToken('refresh-token-secure');

      expect(await storage.getAccessToken()).toBe('auth-token-secure');
      expect(await storage.getRefreshToken()).toBe('refresh-token-secure');
      expect(mockSecureStore.store.get('lifeos_access_token')).toBe('auth-token-secure');
      expect(mockSecureStore.store.get('lifeos_refresh_token')).toBe('refresh-token-secure');
    });

    it('clears auth tokens on logout while leaving non-sensitive preferences', async () => {
      await storage.setAccessToken('token-to-purge');
      await storage.setRefreshToken('refresh-to-purge');
      await storage.setTheme('dark');
      await storage.setNotificationTime('07:30');

      await storage.clearAuthTokens();

      expect(await storage.getAccessToken()).toBeNull();
      expect(await storage.getRefreshToken()).toBeNull();
      expect(await storage.getTheme()).toBe('dark');
      expect(await storage.getNotificationTime()).toBe('07:30');
    });

    it('handles SecureStore errors gracefully without throwing to callers', async () => {
      mockSecureStore.shouldFail = true;

      // Setting tokens when SecureStore fails falls back gracefully and does not throw uncaught error
      await expect(storage.setAccessToken('token-fallback')).resolves.not.toThrow();
      await expect(storage.getAccessToken()).resolves.toBe('token-fallback');
      await expect(storage.clearAuthTokens()).resolves.not.toThrow();
    });

    it('stores non-sensitive user preferences persistently in AsyncStorage', async () => {
      await storage.setTheme('system');
      await storage.setBiometricEnabled(true);
      await storage.setNotificationEnabled(true);
      await storage.setNotificationTime('08:15');
      await storage.setLocale('ar');

      expect(await storage.getTheme()).toBe('system');
      expect(await storage.getBiometricEnabled()).toBe(true);
      expect(await storage.getNotificationEnabled()).toBe(true);
      expect(await storage.getNotificationTime()).toBe('08:15');
      expect(await storage.getLocale()).toBe('ar');
    });
  });

  describe('Native Biometric Authentication', () => {
    it('reports available when hardware exists and biometric is enrolled', async () => {
      mockLocalAuth.hasHardware = true;
      mockLocalAuth.isEnrolled = true;
      mockLocalAuth.supportedTypes = [AuthenticationType.FINGERPRINT];

      const status = await biometricService.checkAvailability();
      expect(status.isAvailable).toBe(true);
      expect(status.isEnrolled).toBe(true);
      expect(status.biometryType).toBe('FINGERPRINT');
    });

    it('detects facial recognition when supported by hardware', async () => {
      mockLocalAuth.hasHardware = true;
      mockLocalAuth.isEnrolled = true;
      mockLocalAuth.supportedTypes = [AuthenticationType.FACIAL_RECOGNITION];

      const status = await biometricService.checkAvailability();
      expect(status.isAvailable).toBe(true);
      expect(status.biometryType).toBe('FACIAL_RECOGNITION');
    });

    it('reports unavailable when device lacks biometric hardware', async () => {
      mockLocalAuth.hasHardware = false;

      const status = await biometricService.checkAvailability();
      expect(status.isAvailable).toBe(false);
      expect(status.isEnrolled).toBe(false);
      expect(status.biometryType).toBe('NONE');
    });

    it('reports unavailable when hardware exists but user has not enrolled biometrics', async () => {
      mockLocalAuth.hasHardware = true;
      mockLocalAuth.isEnrolled = false;

      const status = await biometricService.checkAvailability();
      expect(status.isAvailable).toBe(false);
      expect(status.isEnrolled).toBe(false);
    });

    it('bypasses prompt when biometric app lock is disabled by user', async () => {
      await biometricService.setEnabled(false);

      const authenticated = await biometricService.authenticatePrompt('Test Prompt');
      expect(authenticated).toBe(true);
    });

    it('invokes native prompt and returns true on successful verification', async () => {
      await biometricService.setEnabled(true);
      mockLocalAuth.authResult = { success: true };

      const authenticated = await biometricService.authenticatePrompt('Unlock Life OS');
      expect(authenticated).toBe(true);
    });

    it('returns false and captures user cancellation in detailed result', async () => {
      await biometricService.setEnabled(true);
      mockLocalAuth.authResult = { success: false, error: 'user_cancel' };

      const authenticated = await biometricService.authenticatePrompt('Unlock Life OS');
      expect(authenticated).toBe(false);

      const result = await biometricService.authenticateWithResult('Unlock Life OS');
      expect(result.success).toBe(false);
      expect(result.cancelled).toBe(true);
    });
  });

  describe('Local Notification Engine & Localization', () => {
    it('registers mandatory notification channels with correct importance levels', async () => {
      const channels = notificationService.getChannels();
      expect(channels).toHaveLength(2);

      const planning = channels.find((c) => c.id === 'lifeos-daily-planning');
      expect(planning?.importance).toBe('HIGH');
      expect(planning?.sound).toBe(true);

      const habits = channels.find((c) => c.id === 'lifeos-habits');
      expect(habits?.importance).toBe('DEFAULT');
      expect(habits?.sound).toBe(true);
    });

    it('reschedules daily reminders with duplicate prevention', async () => {
      await notificationService.setEnabled(true);
      await storage.setNotificationTime('08:30');

      await notificationService.rescheduleAll();
      expect(mockNotifications.scheduled.length).toBe(2);

      const scheduledIds = mockNotifications.scheduled.map((s: any) => s.identifier);
      expect(scheduledIds).toContain('reminder-daily-planning');
      expect(scheduledIds).toContain('reminder-evening-habits');

      // Calling rescheduleAll again replaces reminders without accumulating duplicates
      await notificationService.rescheduleAll();
      expect(mockNotifications.scheduled.length).toBe(2);
    });

    it('cancels all scheduled notifications when notifications are disabled', async () => {
      await notificationService.setEnabled(true);
      await notificationService.rescheduleAll();
      expect(mockNotifications.scheduled.length).toBe(2);

      await notificationService.setEnabled(false);
      expect(mockNotifications.scheduled.length).toBe(0);
    });

    it('does not schedule notifications when permission is denied', async () => {
      mockNotifications.permissionGranted = false;
      await notificationService.setEnabled(true);

      await notificationService.rescheduleAll();
      expect(mockNotifications.scheduled.length).toBe(0);
    });

    it('localizes notification titles and bodies into Arabic when locale is ar', async () => {
      await storage.setLocale('ar');
      await storage.setNotificationEnabled(true);

      const reminders = await notificationService.getActiveReminders();
      const planning = reminders.find((r) => r.id === 'reminder-daily-planning');
      const habits = reminders.find((r) => r.id === 'reminder-evening-habits');

      expect(planning?.title).toBe('أولويات اليوم');
      expect(planning?.body).toContain('راجع مهامك المجدولة');

      expect(habits?.title).toBe('تسجيل العادات');
      expect(habits?.body).toContain('خصص 30 ثانية لتسجيل عاداتك');
    });

    it('localizes notification titles and bodies into English when locale is en', async () => {
      await storage.setLocale('en');
      await storage.setNotificationEnabled(true);

      const reminders = await notificationService.getActiveReminders();
      const planning = reminders.find((r) => r.id === 'reminder-daily-planning');
      const habits = reminders.find((r) => r.id === 'reminder-evening-habits');

      expect(planning?.title).toBe("Today's Priorities");
      expect(planning?.body).toContain('Review your scheduled tasks');

      expect(habits?.title).toBe('Habit Check-In');
      expect(habits?.body).toContain('Take 30 seconds to log your routines');
    });
  });
});

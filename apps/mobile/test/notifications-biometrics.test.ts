// Life OS Mobile — Notifications & Biometrics Service Tests
// Standards: FR-AUTH-006, Android Notification Channels

import { describe, it, expect, beforeEach } from 'vitest';
import { notificationService } from '../src/services/notifications';
import { biometricService } from '../src/services/biometrics';

describe('Mobile Notifications & Biometrics Services', () => {
  beforeEach(async () => {
    await notificationService.setEnabled(true);
    await biometricService.setEnabled(false);
  });

  it('should define required Android notification channels with high importance', () => {
    const channels = notificationService.getChannels();
    expect(channels).toHaveLength(2);

    const planningChannel = channels.find((c) => c.id === 'lifeos-daily-planning');
    expect(planningChannel).toBeDefined();
    expect(planningChannel?.name).toContain('Daily Planning');
    expect(planningChannel?.importance).toBe('HIGH');

    const habitChannel = channels.find((c) => c.id === 'lifeos-habits');
    expect(habitChannel).toBeDefined();
    expect(habitChannel?.name).toContain('Habit');
    expect(habitChannel?.importance).toBe('DEFAULT');
  });

  it('should toggle notification service state and persist choice', async () => {
    expect(await notificationService.isEnabled()).toBe(true);

    await notificationService.setEnabled(false);
    expect(await notificationService.isEnabled()).toBe(false);

    await notificationService.setEnabled(true);
    expect(await notificationService.isEnabled()).toBe(true);
  });

  it('should calculate next trigger timestamp for daily reminders accurately', () => {
    const nextTrigger = notificationService.calculateNextTriggerTime(8, 0); // 08:00 AM
    expect(nextTrigger).toBeInstanceOf(Date);
    expect(nextTrigger.getHours()).toBe(8);
    expect(nextTrigger.getMinutes()).toBe(0);
    expect(nextTrigger.getTime()).toBeGreaterThan(Date.now() - 60000); // in future or now
  });

  it('should toggle biometric lock state and support authentication verification', async () => {
    let check = await biometricService.checkAvailability();
    expect(check.isEnabled).toBe(false);

    await biometricService.setEnabled(true);
    check = await biometricService.checkAvailability();
    expect(check.isEnabled).toBe(true);
    expect(check.isAvailable).toBe(true);
    expect(check.biometryType).toBe('FINGERPRINT');

    const authResult = await biometricService.authenticatePrompt('Unlock Life OS');
    expect(authResult).toBe(true);
  });
});

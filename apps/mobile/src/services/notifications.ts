// Life OS Mobile — Real Android Notifications Manager
// Standards: FR-DATA-002 (Privacy First, Local Notification Engine, Zero External Telemetry)

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { storage } from './storage';

// Configure foreground notification behavior
if (Platform.OS !== 'web' && typeof Notifications.setNotificationHandler === 'function') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export interface NotificationChannelConfig {
  id: string;
  name: string;
  description: string;
  importance: 'HIGH' | 'DEFAULT' | 'LOW';
  sound: boolean;
}

export const ANDROID_NOTIFICATION_CHANNELS: NotificationChannelConfig[] = [
  {
    id: 'lifeos-daily-planning',
    name: 'Daily Planning & Priorities',
    description: 'Morning reminders for daily priorities and scheduled tasks',
    importance: 'HIGH',
    sound: true,
  },
  {
    id: 'lifeos-habits',
    name: 'Habit Check-Ins',
    description: 'Evening reminders for routine completion and reflection',
    importance: 'DEFAULT',
    sound: true,
  },
];

export interface ScheduledReminder {
  id: string;
  channelId: string;
  title: string;
  body: string;
  targetHour: number;
  targetMinute: number;
  enabled: boolean;
}

class NotificationService {
  /**
   * Initializes notification channels on Android.
   */
  async registerChannels(): Promise<void> {
    if (Platform.OS !== 'android') return;

    try {
      for (const channel of ANDROID_NOTIFICATION_CHANNELS) {
        let importance = Notifications.AndroidImportance.DEFAULT;
        if (channel.importance === 'HIGH') importance = Notifications.AndroidImportance.HIGH;
        if (channel.importance === 'LOW') importance = Notifications.AndroidImportance.LOW;

        await Notifications.setNotificationChannelAsync(channel.id, {
          name: channel.name,
          description: channel.description,
          importance,
          enableVibrate: true,
          showBadge: false,
        });
      }
    } catch {
      // Ignored in unsupported test environments
    }
  }

  /**
   * Checks or requests local notification permissions from the user.
   */
  async requestPermissions(): Promise<boolean> {
    try {
      const existing = await Notifications.getPermissionsAsync();
      if (existing.granted || existing.status === 'granted') {
        return true;
      }
      const request = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: false, allowSound: true },
      });
      return request.granted || request.status === 'granted';
    } catch {
      return false;
    }
  }

  /**
   * Returns whether notifications are currently allowed and enabled in user preferences.
   */
  async isEnabled(): Promise<boolean> {
    return storage.getNotificationEnabled();
  }

  /**
   * Sets whether notifications are enabled and schedules or cancels accordingly.
   */
  async setEnabled(enabled: boolean): Promise<void> {
    await storage.setNotificationEnabled(enabled);
    if (enabled) {
      await this.rescheduleAll();
    } else {
      await this.cancelAllScheduled();
    }
  }

  /**
   * Returns configured Android notification channels.
   */
  getChannels(): NotificationChannelConfig[] {
    return ANDROID_NOTIFICATION_CHANNELS;
  }

  /**
   * Calculates the next trigger timestamp for a scheduled daily reminder.
   */
  calculateNextTrigger(hour: number, minute: number, now = new Date()): Date {
    const trigger = new Date(now);
    trigger.setHours(hour, minute, 0, 0);
    if (trigger.getTime() <= now.getTime()) {
      trigger.setDate(trigger.getDate() + 1);
    }
    return trigger;
  }

  calculateNextTriggerTime(hour: number, minute: number, now = new Date()): Date {
    return this.calculateNextTrigger(hour, minute, now);
  }

  /**
   * Cancels all scheduled local notifications.
   */
  async cancelAllScheduled(): Promise<void> {
    try {
      if (typeof Notifications.cancelAllScheduledNotificationsAsync === 'function') {
        await Notifications.cancelAllScheduledNotificationsAsync();
      }
    } catch {
      // Ignored
    }
  }

  /**
   * Cancels a specific reminder by its identifier.
   */
  async cancelReminder(identifier: string): Promise<void> {
    try {
      if (typeof Notifications.cancelScheduledNotificationAsync === 'function') {
        await Notifications.cancelScheduledNotificationAsync(identifier);
      }
    } catch {
      // Ignored
    }
  }

  /**
   * Schedules genuine local daily notifications with duplicate prevention.
   */
  async rescheduleAll(): Promise<void> {
    const isEnabled = await this.isEnabled();
    if (!isEnabled) {
      await this.cancelAllScheduled();
      return;
    }

    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      return;
    }

    await this.registerChannels();
    await this.cancelAllScheduled();

    const reminders = await this.getActiveReminders();
    for (const reminder of reminders) {
      if (!reminder.enabled) continue;
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: reminder.id,
          content: {
            title: reminder.title,
            body: reminder.body,
            sound: true,
            data: { channelId: reminder.channelId },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: reminder.targetHour,
            minute: reminder.targetMinute,
            channelId: reminder.channelId,
          },
        });
      } catch {
        // Ignored in test environment
      }
    }
  }

  /**
   * Generates active reminder definitions for Android notifications with localization support.
   */
  async getActiveReminders(): Promise<ScheduledReminder[]> {
    const isEnabled = await this.isEnabled();
    const timeStr = await storage.getNotificationTime();
    const [hStr, mStr] = timeStr.split(':');
    const morningHour = parseInt(hStr || '9', 10);
    const morningMinute = parseInt(mStr || '0', 10);
    const locale = (await storage.getLocale()) || 'en';
    const isArabic = locale === 'ar';

    return [
      {
        id: 'reminder-daily-planning',
        channelId: 'lifeos-daily-planning',
        title: isArabic ? 'أولويات اليوم' : "Today's Priorities",
        body: isArabic
          ? 'راجع مهامك المجدولة وحدد تركيزك لليوم.'
          : 'Review your scheduled tasks and set your focus for today.',
        targetHour: morningHour,
        targetMinute: morningMinute,
        enabled: isEnabled,
      },
      {
        id: 'reminder-evening-habits',
        channelId: 'lifeos-habits',
        title: isArabic ? 'تسجيل العادات' : 'Habit Check-In',
        body: isArabic
          ? 'خصص 30 ثانية لتسجيل عاداتك وتأملاتك لليوم.'
          : 'Take 30 seconds to log your routines and reflections for today.',
        targetHour: 20, // 8:00 PM
        targetMinute: 0,
        enabled: isEnabled,
      },
    ];
  }
}

export const notificationService = new NotificationService();

// Life OS Mobile — Android Notifications Manager
// Standards: FR-DATA-002 (Privacy First, Local Notification Engine, Zero External Telemetry)

import { storage } from './storage';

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
   * Returns whether notifications are currently allowed and enabled.
   */
  async isEnabled(): Promise<boolean> {
    return storage.getNotificationEnabled();
  }

  /**
   * Sets whether notifications are enabled.
   */
  async setEnabled(enabled: boolean): Promise<void> {
    await storage.setNotificationEnabled(enabled);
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
      // Advance to tomorrow if time has already passed today
      trigger.setDate(trigger.getDate() + 1);
    }
    return trigger;
  }

  calculateNextTriggerTime(hour: number, minute: number, now = new Date()): Date {
    return this.calculateNextTrigger(hour, minute, now);
  }

  /**
   * Generates active reminder definitions for Android notifications.
   */
  async getActiveReminders(): Promise<ScheduledReminder[]> {
    const isEnabled = await this.isEnabled();
    const timeStr = await storage.getNotificationTime();
    const [hStr, mStr] = timeStr.split(':');
    const morningHour = parseInt(hStr || '9', 10);
    const morningMinute = parseInt(mStr || '0', 10);

    return [
      {
        id: 'reminder-daily-planning',
        channelId: 'lifeos-daily-planning',
        title: "Today's Priorities",
        body: 'Review your scheduled tasks and set your focus for today.',
        targetHour: morningHour,
        targetMinute: morningMinute,
        enabled: isEnabled,
      },
      {
        id: 'reminder-evening-habits',
        channelId: 'lifeos-habits',
        title: 'Habit Check-In',
        body: 'Take 30 seconds to log your routines and reflections for today.',
        targetHour: 20, // 8:00 PM
        targetMinute: 0,
        enabled: isEnabled,
      },
    ];
  }
}

export const notificationService = new NotificationService();

// Life OS Mobile — Vitest Test Mock for expo-notifications

export const AndroidImportance = {
  HIGH: 4,
  DEFAULT: 3,
  LOW: 2,
};

export const SchedulableTriggerInputTypes = {
  DAILY: 'daily',
};

export const mockNotifications = {
  permissionGranted: true,
  scheduled: [] as any[],
  channels: [] as any[],
  reset() {
    this.permissionGranted = true;
    this.scheduled = [];
    this.channels = [];
  },
};

export function setNotificationHandler(_handler: any) {}

export async function setNotificationChannelAsync(id: string, config: any) {
  mockNotifications.channels.push({ id, ...config });
  return config;
}

export async function getPermissionsAsync() {
  const granted = mockNotifications.permissionGranted;
  return { status: granted ? 'granted' : 'denied', granted };
}

export async function requestPermissionsAsync() {
  const granted = mockNotifications.permissionGranted;
  return { status: granted ? 'granted' : 'denied', granted };
}

export async function scheduleNotificationAsync(request: any) {
  mockNotifications.scheduled.push(request);
  return request.identifier || `mock-id-${Date.now()}`;
}

export async function cancelScheduledNotificationAsync(identifier: string) {
  mockNotifications.scheduled = mockNotifications.scheduled.filter(
    (n) => n.identifier !== identifier
  );
}

export async function cancelAllScheduledNotificationsAsync() {
  mockNotifications.scheduled = [];
}

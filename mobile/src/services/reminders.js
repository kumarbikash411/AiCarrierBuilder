import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export async function scheduleReminder({ title, body, date }) {
  const at = date instanceof Date ? date : new Date(date);
  if (!Number.isFinite(at.getTime()) || at.getTime() <= Date.now()) return null;
  if (Platform.OS === 'web') return null;

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('career-reminders', {
      name: 'Career reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  return Notifications.scheduleNotificationAsync({
    content: { title, body, sound: 'default' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: at,
      ...(Platform.OS === 'android' ? { channelId: 'career-reminders' } : {}),
    },
  });
}

export async function cancelReminder(id) {
  if (!id || Platform.OS === 'web') return;
  try { await Notifications.cancelScheduledNotificationAsync(id); } catch { /* already delivered or removed */ }
}

export function dateAtNine(dateValue) {
  const date = new Date(dateValue);
  date.setHours(9, 0, 0, 0);
  return date;
}

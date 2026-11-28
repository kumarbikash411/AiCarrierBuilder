const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const { Platform } = require('react-native');
const Notifications = require('expo-notifications');

const exactKeys = new Set(['trackedExamAlerts', 'customJobPlatforms', 'dailyQuizStreak']);
const prefixes = ['dailyCareerPlan:', 'prepProgress:', 'examReminder:', 'applicationReminder:'];
const reminderPrefixes = ['examReminder:', 'applicationReminder:'];

async function clearAccountDeviceData() {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) =>
    exactKeys.has(key) || prefixes.some((prefix) => key.startsWith(prefix))
  );
  const reminders = await AsyncStorage.multiGet(keys.filter((key) =>
    reminderPrefixes.some((prefix) => key.startsWith(prefix))
  ));
  const failures = [];
  if (Platform.OS !== 'web') {
    const results = await Promise.allSettled(reminders.filter(([, id]) => id).map(([, id]) =>
      Notifications.cancelScheduledNotificationAsync(id)
    ));
    failures.push(...results.filter((result) => result.status === 'rejected'));
  }
  try {
    await AsyncStorage.multiRemove(keys);
  } catch (error) {
    failures.push(error);
  }
  if (failures.length) throw new Error('Could not clear all local data or reminders.');
}

module.exports = { clearAccountDeviceData };

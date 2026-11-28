const test = require('node:test');
const assert = require('node:assert/strict');

test('account cleanup removes only career data and cancels its scheduled reminders', async () => {
  const values = new Map([
    ['dailyCareerPlan:2026-11-28', '{}'], ['trackedExamAlerts', '[]'],
    ['examReminder:one', 'exam-id'], ['applicationReminder:two', 'application-id'],
    ['customJobPlatforms', '[]'], ['appLanguage', 'hi'], ['translations:hi', '{}'],
  ]);
  const cancelled = [];
  const storage = {
    getAllKeys: async () => [...values.keys()],
    multiGet: async (keys) => keys.map((key) => [key, values.get(key)]),
    multiRemove: async (keys) => keys.forEach((key) => values.delete(key)),
  };
  for (const [name, exports] of [
    ['../node_modules/@react-native-async-storage/async-storage', { default: storage }],
    ['../node_modules/expo-notifications', { cancelScheduledNotificationAsync: async (id) => cancelled.push(id) }],
    ['../node_modules/react-native', { Platform: { OS: 'ios' } }],
  ]) {
    const id = require.resolve(name);
    require.cache[id] = { id, filename: id, loaded: true, exports };
  }
  const { clearAccountDeviceData } = require('../src/services/accountData');
  await clearAccountDeviceData();
  assert.deepEqual(cancelled.sort(), ['application-id', 'exam-id']);
  assert.deepEqual([...values.keys()].sort(), ['appLanguage', 'translations:hi']);

  values.set('examReminder:one', 'exam-id');
  require.cache[require.resolve('../node_modules/expo-notifications')].exports.cancelScheduledNotificationAsync =
    async () => { throw new Error('notification service unavailable'); };
  await assert.rejects(clearAccountDeviceData(), /Could not clear all local data or reminders/);
});

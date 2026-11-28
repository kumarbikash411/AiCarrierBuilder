const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const SecureStore = require('expo-secure-store');
const { Platform } = require('react-native');

const KEY = 'authToken';
let migration;

async function migrateToken() {
  const secureToken = await SecureStore.getItemAsync(KEY);
  const legacyToken = await AsyncStorage.getItem(KEY);
  if (!secureToken && legacyToken) await SecureStore.setItemAsync(KEY, legacyToken);
  if (legacyToken) await AsyncStorage.removeItem(KEY);
}

async function ensureMigration() {
  if (!migration) {
    migration = migrateToken().catch((error) => {
      migration = null;
      throw error;
    });
  }
  await migration;
}

async function withStorage(operation) {
  try {
    return await operation();
  } catch (cause) {
    const error = new Error('Could not access secure session storage. Please try again.');
    error.code = 'AUTH_STORAGE_ERROR';
    error.cause = cause;
    throw error;
  }
}

async function getAuthToken() {
  return withStorage(async () => {
    if (Platform.OS === 'web') return AsyncStorage.getItem(KEY);
    await ensureMigration();
    return SecureStore.getItemAsync(KEY);
  });
}

async function setAuthToken(token) {
  return withStorage(async () => {
    if (Platform.OS === 'web') return AsyncStorage.setItem(KEY, token);
    await ensureMigration();
    await SecureStore.setItemAsync(KEY, token);
  });
}

async function removeAuthToken() {
  return withStorage(async () => {
    if (Platform.OS === 'web') return AsyncStorage.removeItem(KEY);
    await ensureMigration();
    await SecureStore.deleteItemAsync(KEY);
  });
}

module.exports = { getAuthToken, setAuthToken, removeAuthToken };

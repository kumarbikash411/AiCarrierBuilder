const test = require('node:test');
const assert = require('node:assert/strict');

function createStorage(platform = 'ios') {
  let legacy = null;
  let secure = null;
  let failWrite = false;
  const asyncStorage = {
    getItem: async () => legacy,
    setItem: async (key, value) => { legacy = value; },
    removeItem: async () => { legacy = null; },
  };
  const secureStore = {
    getItemAsync: async () => secure,
    setItemAsync: async (key, value) => {
      if (failWrite) throw new Error('unavailable');
      secure = value;
    },
    deleteItemAsync: async () => { secure = null; },
  };
  for (const [name, exports] of [
    ['../node_modules/@react-native-async-storage/async-storage', { default: asyncStorage }],
    ['../node_modules/expo-secure-store', secureStore],
    ['../node_modules/react-native', { Platform: { OS: platform } }],
  ]) {
    const id = require.resolve(name);
    require.cache[id] = { id, filename: id, loaded: true, exports };
  }
  delete require.cache[require.resolve('../src/services/authStorage')];
  return {
    storage: require('../src/services/authStorage'),
    setLegacy: (value) => { legacy = value; },
    setSecure: (value) => { secure = value; },
    failWrites: (value) => { failWrite = value; },
    values: () => ({ legacy, secure }),
  };
}

test('native sessions migrate to secure storage and logout removes the token', async () => {
  const context = createStorage();
  context.setLegacy('old-session');
  assert.equal(await context.storage.getAuthToken(), 'old-session');
  assert.deepEqual(context.values(), { legacy: null, secure: 'old-session' });
  await context.storage.setAuthToken('new-session');
  assert.equal(await context.storage.getAuthToken(), 'new-session');
  await context.storage.removeAuthToken();
  assert.deepEqual(context.values(), { legacy: null, secure: null });
});

test('failed migration preserves the legacy token and can be retried', async () => {
  const context = createStorage();
  context.setLegacy('old-session');
  context.failWrites(true);
  await assert.rejects(context.storage.getAuthToken(), { code: 'AUTH_STORAGE_ERROR' });
  assert.deepEqual(context.values(), { legacy: 'old-session', secure: null });
  context.failWrites(false);
  assert.equal(await context.storage.getAuthToken(), 'old-session');
});

test('migration keeps the secure token when a stale legacy token exists', async () => {
  const context = createStorage();
  context.setLegacy('stale-session');
  context.setSecure('current-session');
  assert.equal(await context.storage.getAuthToken(), 'current-session');
  assert.deepEqual(context.values(), { legacy: null, secure: 'current-session' });
});

test('web continues to use its existing storage', async () => {
  const context = createStorage('web');
  await context.storage.setAuthToken('web-session');
  assert.equal(await context.storage.getAuthToken(), 'web-session');
  assert.deepEqual(context.values(), { legacy: 'web-session', secure: null });
  await context.storage.removeAuthToken();
  assert.equal(await context.storage.getAuthToken(), null);
});

// Life OS Mobile — Vitest Test Mock for @react-native-async-storage/async-storage
//
// Backed by a global so the store outlives a module reset, the way a phone's
// storage outlives the app process. Without that, a test cannot tell the
// difference between "the cache was never written" and "the app restarted".
const scope = globalThis as { __asyncStorageMock?: Map<string, string> };
const storage = (scope.__asyncStorageMock ??= new Map<string, string>());

const AsyncStorage = {
  getItem: async (key: string) => storage.get(key) ?? null,
  setItem: async (key: string, value: string) => {
    storage.set(key, value);
  },
  removeItem: async (key: string) => {
    storage.delete(key);
  },
  clear: async () => {
    storage.clear();
  },
};

export default AsyncStorage;

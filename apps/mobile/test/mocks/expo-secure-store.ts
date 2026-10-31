// Life OS Mobile — Vitest Test Mock for expo-secure-store

export const mockSecureStore = {
  store: new Map<string, string>(),
  available: true,
  shouldFail: false,
  reset() {
    this.store.clear();
    this.available = true;
    this.shouldFail = false;
  },
};

export const AFTER_FIRST_UNLOCK = 1;

export async function isAvailableAsync(): Promise<boolean> {
  return mockSecureStore.available;
}

export async function getItemAsync(key: string): Promise<string | null> {
  if (mockSecureStore.shouldFail) throw new Error('SecureStore simulated failure');
  return mockSecureStore.store.get(key) ?? null;
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  if (mockSecureStore.shouldFail) throw new Error('SecureStore simulated failure');
  mockSecureStore.store.set(key, value);
}

export async function deleteItemAsync(key: string): Promise<void> {
  if (mockSecureStore.shouldFail) throw new Error('SecureStore simulated failure');
  mockSecureStore.store.delete(key);
}

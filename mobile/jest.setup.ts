import { storage } from '@/lib/storage';

// MMKV is a native (Nitro) module: use an in-memory stand-in under Jest.
jest.mock('react-native-mmkv', () => {
  const store = new Map<string, string>();
  return {
    createMMKV: () => ({
      getString: (k: string) => store.get(k),
      set: (k: string, v: string) => void store.set(k, v),
      remove: (k: string) => store.delete(k),
      clearAll: () => store.clear(),
      getAllKeys: () => [...store.keys()],
    }),
  };
});

beforeEach(() => {
  storage.clearAll();
});

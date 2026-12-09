import { createMMKV } from 'react-native-mmkv';

// One interface over the key-value store so the backing library can be swapped in one file.
export type KeyValueStorage = {
  getString(key: string): string | undefined;
  setString(key: string, value: string): void;
  remove(key: string): void;
  clearAll(): void;
  keys(): string[];
};

const mmkv = createMMKV({ id: 'gather' });

export const storage: KeyValueStorage = {
  getString: (key) => mmkv.getString(key),
  setString: (key, value) => mmkv.set(key, value),
  remove: (key) => {
    mmkv.remove(key);
  },
  clearAll: () => mmkv.clearAll(),
  keys: () => mmkv.getAllKeys(),
};

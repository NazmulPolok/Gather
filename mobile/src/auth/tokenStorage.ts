import * as SecureStore from 'expo-secure-store';

// The JWT lives only in the OS keystore (never in MMKV or AsyncStorage).
const TOKEN_KEY = 'gather.access_token';

export const tokenStorage = {
  get: () => SecureStore.getItemAsync(TOKEN_KEY),
  set: (token: string) => SecureStore.setItemAsync(TOKEN_KEY, token),
  clear: () => SecureStore.deleteItemAsync(TOKEN_KEY),
};

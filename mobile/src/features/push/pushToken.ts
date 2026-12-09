import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { isApiError } from '@/api/errors';
import { socialApi } from '@/auth/session';
import { storage } from '@/lib/storage';

const TOKEN_KEY = 'push.token';
const DISMISSED_KEY = 'push.prompt.dismissed';

export type PushState =
  | 'unsupported' // simulator/emulator without Google Play, or web
  | 'not-configured' // no EAS project id yet
  | 'undetermined' // never asked
  | 'denied'
  | 'granted';

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId;
}

export async function getPushState(): Promise<PushState> {
  if (!Device.isDevice) return 'unsupported';
  const perm = await Notifications.getPermissionsAsync();
  if (perm.granted) return projectId() ? 'granted' : 'not-configured';
  return perm.canAskAgain && perm.status === 'undetermined' ? 'undetermined' : 'denied';
}

export const promptDismissed = (): boolean => storage.getString(DISMISSED_KEY) === '1';
export const dismissPrompt = (): void => storage.setString(DISMISSED_KEY, '1');

/** Asks the OS for permission (call only after the in-context explanation). Returns the resulting state. */
export async function requestPushPermission(): Promise<PushState> {
  await Notifications.requestPermissionsAsync();
  return getPushState();
}

/** Gets the Expo push token and registers it with the backend. Safe to call repeatedly. */
export async function registerPushToken(): Promise<'registered' | PushState> {
  const state = await getPushState();
  if (state !== 'granted') return state;
  const id = projectId();
  if (!id) return 'not-configured';
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
  await socialApi.registerPushToken({
    token,
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    deviceName: Device.deviceName ?? undefined,
    appVersion: Constants.expoConfig?.version,
  });
  storage.setString(TOKEN_KEY, token);
  return 'registered';
}

/** Best-effort: removes this device's token from the account before sign-out. Never blocks sign-out. */
export async function unregisterPushToken(): Promise<void> {
  const token = storage.getString(TOKEN_KEY);
  if (!token) return;
  try {
    await socialApi.unregisterPushToken(token);
  } catch (e) {
    // A 401 means the session is already gone; the backend moves the token to the next account that signs in.
    if (!isApiError(e)) throw e;
  }
  storage.remove(TOKEN_KEY);
}

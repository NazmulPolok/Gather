import { AndroidImportance, setNotificationChannelAsync } from 'expo-notifications';
import { Platform } from 'react-native';

export const CHANNELS = [
  { id: 'messages', name: 'Messages', importance: AndroidImportance.HIGH },
  { id: 'social', name: 'Friends and groups', importance: AndroidImportance.DEFAULT },
  { id: 'shop', name: 'Shop', importance: AndroidImportance.DEFAULT },
  { id: 'default', name: 'Other', importance: AndroidImportance.DEFAULT },
] as const;

export async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Promise.all(
    CHANNELS.map((c) =>
      setNotificationChannelAsync(c.id, { name: c.name, importance: c.importance }),
    ),
  );
}

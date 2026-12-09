import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Linking } from 'react-native';

import type { PickedFile } from './uploadRules';

export type PickResult =
  | { status: 'picked'; files: PickedFile[] }
  | { status: 'cancelled' }
  | { status: 'denied'; message: string };

function fromAsset(a: ImagePicker.ImagePickerAsset): PickedFile {
  const fallback = a.type === 'video' ? 'video.mp4' : 'photo.jpg';
  return {
    uri: a.uri,
    name: a.fileName ?? fallback,
    size: a.fileSize ?? null,
    mimeType: a.mimeType ?? null,
  };
}

const DENIED_COPY = (what: string) => `${what} access is off. Turn it on in Settings to continue.`;

export async function pickFromLibrary(): Promise<PickResult> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted && perm.accessPrivileges !== 'limited') {
    return { status: 'denied', message: DENIED_COPY('Photo') };
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    allowsMultipleSelection: true,
    selectionLimit: 5,
    quality: 1,
  });
  if (result.canceled) return { status: 'cancelled' };
  return { status: 'picked', files: result.assets.map(fromAsset) };
}

export async function takePhoto(): Promise<PickResult> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return { status: 'denied', message: DENIED_COPY('Camera') };
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  if (result.canceled) return { status: 'cancelled' };
  return { status: 'picked', files: result.assets.map(fromAsset) };
}

export async function pickDocument(): Promise<PickResult> {
  const result = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return { status: 'cancelled' };
  return {
    status: 'picked',
    files: result.assets.map((a) => ({
      uri: a.uri,
      name: a.name,
      size: a.size ?? null,
      mimeType: a.mimeType ?? null,
    })),
  };
}

export function openSettings(): void {
  void Linking.openSettings();
}

import * as ImagePicker from 'expo-image-picker';

import type { PickedFile } from '@/features/chat/uploadRules';

export type SinglePick =
  | { status: 'picked'; file: PickedFile }
  | { status: 'cancelled' }
  | { status: 'denied'; message: string };

const DENIED = 'Photo access is off. Turn it on in Settings to continue.';

async function ensureLibrary(): Promise<boolean> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return perm.granted || perm.accessPrivileges === 'limited';
}

function toFile(a: ImagePicker.ImagePickerAsset, fallback: string): PickedFile {
  return {
    uri: a.uri,
    name: a.fileName ?? fallback,
    size: a.fileSize ?? null,
    mimeType: a.mimeType ?? null,
  };
}

/** Picks one image and lets the user crop it to `aspect` (1:1 for an avatar, 16:9 for a cover). */
export async function pickCroppedImage(aspect: [number, number]): Promise<SinglePick> {
  if (!(await ensureLibrary())) return { status: 'denied', message: DENIED };
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect,
    quality: 0.9,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  return asset ? { status: 'picked', file: toFile(asset, 'image.jpg') } : { status: 'cancelled' };
}

export async function pickVideo(): Promise<SinglePick> {
  if (!(await ensureLibrary())) return { status: 'denied', message: DENIED };
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'],
    allowsMultipleSelection: false,
    quality: 1,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  return asset ? { status: 'picked', file: toFile(asset, 'video.mp4') } : { status: 'cancelled' };
}

import { File, Paths } from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';

import { absoluteMediaUrl } from '@/api/media';

export type MediaResult = { ok: true } | { ok: false; message: string };

function safeName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) || 'file';
}

/** Attachments are served with attachment disposition, so we download to cache and hand the file over. */
export async function downloadToCache(path: string, name: string): Promise<File> {
  const url = absoluteMediaUrl(path);
  if (!url) throw new Error('This file is not available.');
  const target = new File(Paths.cache, `${Date.now()}-${safeName(name)}`);
  return File.downloadFileAsync(url, target);
}

export async function openOrShare(path: string, name: string): Promise<MediaResult> {
  try {
    const file = await downloadToCache(path, name);
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, message: "Sharing isn't available on this device." };
    }
    await Sharing.shareAsync(file.uri, { dialogTitle: name });
    return { ok: true };
  } catch {
    return {
      ok: false,
      message: "Couldn't download the file. Check your connection and try again.",
    };
  }
}

export async function saveToGallery(path: string, name: string): Promise<MediaResult> {
  const permission = await MediaLibrary.requestPermissionsAsync(true);
  if (!permission.granted) {
    return {
      ok: false,
      message: permission.canAskAgain
        ? 'Allow access to your photos to save this file.'
        : 'Photo access is off. Turn it on in Settings to save files.',
    };
  }
  try {
    const file = await downloadToCache(path, name);
    await MediaLibrary.saveToLibraryAsync(file.uri);
    return { ok: true };
  } catch {
    return { ok: false, message: "Couldn't save the file. Try again." };
  }
}

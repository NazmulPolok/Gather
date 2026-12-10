import { uploadFile } from '@/api/upload';
import { ensureFreshToken } from '@/auth/session';
import { env } from '@/config/env';
import type { PickedFile } from '@/features/chat/uploadRules';

/** Uploads one picture to the shop media endpoint and returns the stored relative path. */
export async function uploadShopImage(file: PickedFile): Promise<string> {
  const body = (await uploadFile({
    url: `${env.apiUrl}/api/shop/upload`,
    token: await ensureFreshToken(),
    file: { uri: file.uri, name: file.name, mimeType: file.mimeType ?? 'image/jpeg' },
    timeoutMs: 120_000,
  }).promise) as { image_url?: string } | undefined;
  if (!body?.image_url) throw new Error('The upload did not return an image.');
  return body.image_url;
}

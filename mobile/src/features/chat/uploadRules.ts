// Mirrors backend/app/core/media.py so bad files are rejected before any bytes are uploaded.
const MB = 1024 * 1024;
export const MAX_IMAGE_BYTES = 15 * MB;
export const MAX_ATTACHMENT_BYTES = 25 * MB;

const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
const VIDEO_EXT = ['.mp4', '.mov'];
const VOICE_EXT = ['.mp3', '.wav', '.ogg', '.oga', '.m4a', '.aac', '.webm'];
const DOC_EXT = [
  '.pdf',
  '.txt',
  '.csv',
  '.rtf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.odt',
  '.ods',
  '.odp',
  '.zip',
];

export type AttachmentKind = 'image' | 'video' | 'voice' | 'document';

export type PickedFile = {
  uri: string;
  name: string;
  size: number | null;
  mimeType?: string | null;
};

export type Validation = { ok: true; kind: AttachmentKind } | { ok: false; message: string };

export function extensionOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i < 0 ? '' : name.slice(i).toLowerCase();
}

export function kindOfExtension(ext: string): AttachmentKind | null {
  if (IMAGE_EXT.includes(ext)) return 'image';
  if (VIDEO_EXT.includes(ext)) return 'video';
  if (VOICE_EXT.includes(ext)) return 'voice';
  if (DOC_EXT.includes(ext)) return 'document';
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes >= MB) return `${(bytes / MB).toFixed(bytes >= 10 * MB ? 0 : 1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Friendly, specific copy: say what is wrong and what the limit is. */
export function validateAttachment(file: PickedFile): Validation {
  const kind = kindOfExtension(extensionOf(file.name));
  if (!kind) {
    return {
      ok: false,
      message: `"${file.name}" can't be sent. Photos, mp4 or mov video, audio and common documents are supported.`,
    };
  }
  if (file.size !== null && file.size <= 0) return { ok: false, message: 'That file is empty.' };
  const limit = kind === 'image' ? MAX_IMAGE_BYTES : MAX_ATTACHMENT_BYTES;
  if (file.size !== null && file.size > limit) {
    return {
      ok: false,
      message: `That ${kind === 'image' ? 'photo' : 'file'} is ${formatBytes(file.size)}. The limit is ${formatBytes(limit)}.`,
    };
  }
  return { ok: true, kind };
}

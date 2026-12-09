import { env } from '@/config/env';

/** Backend media is stored as relative `/uploads/...` paths. Never pass local `file://` or `blob:` URIs on. */
export function absoluteMediaUrl(
  path: string | null | undefined,
  baseUrl: string = env.apiUrl,
): string | null {
  if (!path) return null;
  if (/^(file|blob|data|content):/i.test(path)) return null;
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith('preset:')) return null;
  return `${baseUrl}${path.startsWith('/') ? '' : '/'}${path}`;
}

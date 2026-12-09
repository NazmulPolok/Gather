// Backend rule (SignupRequest.username): 3 to 24 characters, letters, numbers and underscores.
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,24}$/;

export function isValidUsername(value: unknown): value is string {
  return typeof value === 'string' && USERNAME_PATTERN.test(value);
}

/** Only these schemes may be opened from user content. */
const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:']);

export function isSafeExternalUrl(raw: string): boolean {
  try {
    return SAFE_SCHEMES.has(new URL(raw).protocol);
  } catch {
    return false;
  }
}
